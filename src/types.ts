export type LevelType = 'UCE' | 'UACE';
export type SessionType = 'practical' | 'theory';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'rejected' | 'cancelled';
export type ResourceLevel = 'general' | 'UCE' | 'UACE';
export type ResourceAccess = 'public' | 'students' | 'paid' | 'course';
export type DiscountType = 'percent' | 'fixed';

export type AdminPage =
  | 'dashboard'
  | 'bookings'
  | 'payments'
  | 'students'
  | 'messages'
  | 'courses'
  | 'services'
  | 'discounts'
  | 'resources'
  | 'reports'
  | 'settings'
  | 'student-portal';

export interface BookingItem {
  id: string;
  title: string;
  price: number;
  kind?: 'service' | 'course';
}

export interface Booking {
  id: string;
  bookingRef: string;
  ownerId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  userSchool?: string;
  level: LevelType;
  type: SessionType;
  date: string;
  time: string;
  items: BookingItem[];
  subtotal?: number;
  discountCode?: string;
  discountAmount?: number;
  total: number;
  transactionId: string;
  paymentNetwork?: string;
  senderName?: string;
  source?: 'online' | 'walk-in';
  status: BookingStatus;
  rejectionReason?: string;
  verifiedBy?: string;
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInvite {
  id: string;
  email: string;
  name: string;
  addedBy: string;
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  school?: string;
  photoURL?: string;
  updatedAt: string;
}

export interface Entitlement {
  uid: string;
  hasPaidAccess: boolean;
  unlockedCourseIds: string[];
  updatedAt: string;
}

export interface BookedSlot {
  id: string;
  date: string;
  time: string;
  bookingId: string;
  ownerId: string;
  status: 'reserved' | 'confirmed';
  updatedAt: string;
}

export interface CourseModule {
  title: string;
  description: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  level: LevelType;
  type: SessionType;
  price: number;
  totalDuration?: string;
  active: boolean;
  enrolledCount?: number;
  modules: CourseModule[];
  createdAt: string;
  updatedAt: string;
}

export interface ServiceItem {
  id: string;
  label: string;
  title: string;
  desc: string;
  duration: string;
  price: number;
  level: LevelType;
  type: SessionType;
  active: boolean;
  updatedAt: string;
}

export interface Discount {
  id: string;
  code: string;
  type: DiscountType;
  value: number;
  description?: string;
  minAmount: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  maxUses?: number | null;
  maxUsesPerUser?: number | null;
  usedCount: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudyResource {
  id: string;
  title: string;
  description?: string;
  level: ResourceLevel;
  access: ResourceAccess;
  courseId?: string;
  tags: string[];
  fileName: string;
  fileType: string;
  size: number;
  chunkCount: number;
  downloadCount: number;
  uploadedAt: string;
  updatedAt: string;
}

export interface PaymentNumber {
  value: string;
  network: string;
}

export interface PlatformSettings {
  paymentNumbers: PaymentNumber[];
  whatsapp: string;
  email: string;
  businessName: string;
  defaultDuration: number;
  autoConfirm: boolean;
  updatedAt?: string;
}

export interface StudentSummary {
  uid?: string;
  ownerIds?: string[];
  hasAccount?: boolean;
  photoURL?: string;
  isCurrentAdmin?: boolean;
  email: string;
  name: string;
  phone: string;
  school: string;
  bookings: Booking[];
  bookingCount: number;
  totalSpent: number;
  downloadsCount: number;
}

export interface Conversation {
  id: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  studentPhoto?: string;
  lastMessage: string;
  lastSenderRole: 'student' | 'admin';
  lastMessageAt: string;
  unreadByAdmin: number;
  unreadByStudent: number;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'student' | 'admin';
  text: string;
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  msg: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

export interface DefaultServiceSeed {
  id: string;
  label: string;
  title: string;
  desc: string;
  duration: string;
  price: number;
  level: LevelType;
  type: SessionType;
}
