import { NextFunction, Request, Response } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { eq, isNull, and } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { profiles, staffPermissions, userRoles } from '../db/schema.ts';

export type StaffRole = 'OWNER' | 'ADMIN' | 'STAFF';

export interface StaffContext {
  profile: typeof profiles.$inferSelect;
  role: StaffRole;
  permissions: typeof staffPermissions.$inferSelect | null;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  staff?: StaffContext;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Empty authentication token' });
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

export const requireStaff = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const uid = req.user.uid;
    const email = (req.user.email || '').trim().toLowerCase();

    let [profile] = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);

    if (!profile && email) {
      // Link pre-provisioned staff account on first Google Sign-In
      const [invited] = await db
        .select()
        .from(profiles)
        .where(and(eq(profiles.email, email), isNull(profiles.uid)))
        .limit(1);

      if (invited) {
        const [linked] = await db
          .update(profiles)
          .set({
            uid,
            lastLoginAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(profiles.id, invited.id))
          .returning();
        profile = linked;
      }
    } else if (profile) {
      await db
        .update(profiles)
        .set({ lastLoginAt: new Date() })
        .where(eq(profiles.id, profile.id));
    }

    if (!profile) {
      return res.status(403).json({
        error: 'Access denied. Your account is not registered as authorized store staff.',
      });
    }

    if (!profile.isActive) {
      return res.status(403).json({
        error: 'Your staff account has been disabled by the store owner.',
      });
    }

    const [roleRow] = await db
      .select()
      .from(userRoles)
      .where(eq(userRoles.userId, profile.id))
      .limit(1);

    if (!roleRow) {
      return res.status(403).json({ error: 'Access denied. No role assigned.' });
    }

    const [permsRow] = await db
      .select()
      .from(staffPermissions)
      .where(eq(staffPermissions.userId, profile.id))
      .limit(1);

    req.staff = {
      profile,
      role: roleRow.role,
      permissions: permsRow ?? null,
    };

    next();
  } catch (error) {
    console.error('Staff verification failed:', error);
    return res.status(500).json({ error: 'Failed to verify staff permissions' });
  }
};

export const requireRoles = (...allowed: StaffRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.staff) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!allowed.includes(req.staff.role)) {
      return res.status(403).json({
        error: `Forbidden: Requires ${allowed.join(' or ')} role`,
      });
    }
    next();
  };
};

export const canManageProducts = (staff: StaffContext): boolean => {
  if (staff.role === 'OWNER' || staff.role === 'ADMIN') return true;
  return Boolean(staff.permissions?.canManageProducts);
};

export const canManageCategories = (staff: StaffContext): boolean => {
  if (staff.role === 'OWNER' || staff.role === 'ADMIN') return true;
  return Boolean(staff.permissions?.canManageCategories);
};

export const canManageInventory = (staff: StaffContext): boolean => {
  if (staff.role === 'OWNER' || staff.role === 'ADMIN') return true;
  return Boolean(staff.permissions?.canManageInventory);
};

export const canViewOrders = (staff: StaffContext): boolean => {
  if (staff.role === 'OWNER' || staff.role === 'ADMIN') return true;
  return staff.permissions ? staff.permissions.canViewOrders : true;
};

export const canUpdateOrderStatus = (staff: StaffContext, targetStatus: string): boolean => {
  if (staff.role === 'OWNER' || staff.role === 'ADMIN') return true;
  if (!staff.permissions?.canUpdateOrderStatus) return false;
  const allowed = staff.permissions.allowedOrderStatuses || [];
  return allowed.includes(targetStatus);
};
