export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  department: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductImage {
  id: number;
  productId: number;
  imageUrl: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductVariant {
  id: number;
  productId: number;
  size: string;
  colorName: string;
  colorHex: string;
  variantSku: string;
  isActive: boolean;
  quantity: number;
  lowStockThreshold: number;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string;
  fabricCare: string;
  categoryId: number;
  department: string;
  sku: string;
  regularPrice: string;
  discountedPrice: string | null;
  regularPriceNum: number;
  discountedPriceNum: number | null;
  effectivePrice: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isPublished: boolean;
  popularityScore: number;
  createdAt: string;
  updatedAt: string;
  category: Category | null;
  images: ProductImage[];
  variants: ProductVariant[];
  totalStock: number;
}

export interface StoreSettings {
  id: number;
  storeName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  currencySymbol: string;
  defaultDeliveryCharge: string;
  freeDeliveryThreshold: string;
  announcementText: string;
  announcementEnabled: boolean;
  faviconUrl?: string | null;
  ownerBootstrapped: boolean;
}

export interface CartItem {
  variantId: number;
  productId: number;
  productSlug: string;
  productName: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  maxStock: number;
}

export type OrderStatus =
  | 'New'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number | null;
  variantId: number | null;
  productNameSnapshot: string;
  skuSnapshot: string;
  sizeSnapshot: string;
  colorSnapshot: string;
  imageUrlSnapshot: string | null;
  unitPriceSnapshot: string;
  quantity: number;
  lineTotal: string;
}

export interface OrderStatusHistoryEntry {
  id: number;
  orderId: number;
  previousStatus: string | null;
  newStatus: string;
  note: string | null;
  changedByName: string;
  createdAt: string;
}

export interface Order {
  id: number;
  orderNumber: string;
  trackingToken?: string;
  customerId: number;
  customerName: string;
  phone: string;
  email: string | null;
  province: string;
  district: string;
  municipality: string;
  wardNumber: string;
  fullAddress: string;
  orderNotes: string | null;
  paymentMethod: string;
  paymentStatus: 'UNPAID' | 'COLLECTED' | 'REFUNDED';
  status: OrderStatus;
  subtotal: string;
  deliveryCharge: string;
  grandTotal: string;
  internalNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  items?: OrderItem[];
  history?: OrderStatusHistoryEntry[];
}

export type StaffRole = 'OWNER' | 'ADMIN' | 'STAFF';

export interface StaffPermissions {
  canManageProducts: boolean;
  canManageInventory: boolean;
  canManageCategories: boolean;
  canViewOrders: boolean;
  canUpdateOrderStatus: boolean;
  allowedOrderStatuses: string[];
}

export interface StaffProfile {
  id: number;
  uid: string | null;
  email: string;
  fullName: string;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  role: StaffRole;
  permissions: StaffPermissions | null;
}

export interface AuditLogEntry {
  id: number;
  actorUserId: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}
