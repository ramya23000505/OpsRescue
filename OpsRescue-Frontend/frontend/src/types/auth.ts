export const USER_ROLES = [
  'Admin',
  'Operations Manager',
  'Operations User',
  'Delivery Partner',
] as const;

export const SELF_SERVICE_REGISTRATION_ROLES = [
  'Operations Manager',
  'Operations User',
  'Delivery Partner',
] as const;

export type RegistrationRole = (typeof SELF_SERVICE_REGISTRATION_ROLES)[number];

export type UserRole = (typeof USER_ROLES)[number];
export type CommonRegistrationField = 'firstName' | 'lastName' | 'username' | 'email' | 'phoneNumber' | 'password';

export interface OperationsProfile {
  employeeId: string;
  department: string;
  branchLocation: string;
  designation: string;
}

export interface DeliveryPartnerProfile {
  partnerId: string;
  companyName: string;
  vehicleNumber: string;
  operatingLocation: string;
}

export type RoleProfile = OperationsProfile | DeliveryPartnerProfile | null;
export type RoleFieldKey = keyof OperationsProfile | keyof DeliveryPartnerProfile;

export interface AuthResponse {
  userId: number;
  fullName: string;
  username: string;
  email: string;
  role: UserRole;
  token: string;
  approvalStatus?: 'Pending' | 'Approved' | 'Rejected' | string;
  message?: string;
  roleProfile: RoleProfile;
}

export type AuthenticatedUser = Omit<AuthResponse, 'token'>;

export interface RoleFieldsResponse {
  commonFields: CommonRegistrationField[];
  roles: Record<UserRole, RoleFieldKey[]>;
}

export interface LoginPayload {
  emailOrUsername: string;
  password: string;
}

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  phoneNumber: string;
  password: string;
  role: RegistrationRole;
  employeeId?: string;
  department?: string;
  branchLocation?: string;
  designation?: string;
  partnerId?: string;
  companyName?: string;
  vehicleNumber?: string;
  operatingLocation?: string;
}

export interface RegistrationRequest {
  userId: number;
  fullName: string;
  username: string;
  email: string;
  phoneNumber: string;
  role: RegistrationRole | 'Admin';
  employeeId?: string;
  department?: string;
  branchLocation?: string;
  designation?: string;
  partnerId?: string;
  companyName?: string;
  vehicleNumber?: string;
  operatingLocation?: string;
  approvalStatus: string;
  createdAt: string;
  reviewedBy?: number | null;
  reviewedAt?: string | null;
}

export const DEFAULT_ROLE_FIELDS: RoleFieldsResponse = {
  commonFields: ['firstName', 'lastName', 'username', 'email', 'phoneNumber', 'password'],
  roles: {
    Admin: [],
    'Operations Manager': ['employeeId', 'department', 'branchLocation', 'designation'],
    'Operations User': ['employeeId', 'department', 'branchLocation', 'designation'],
    'Delivery Partner': ['partnerId', 'companyName', 'vehicleNumber', 'operatingLocation'],
  },
};

export const ROLE_DASHBOARD_PATHS: Record<UserRole, string> = {
  Admin: '/dashboard/admin',
  'Operations Manager': '/dashboard/operations-manager',
  'Operations User': '/dashboard/operations-user',
  'Delivery Partner': '/dashboard/delivery-partner',
};

export const ROLE_DASHBOARD_ENDPOINTS: Record<UserRole, string> = {
  Admin: '/Dashboard/admin',
  'Operations Manager': '/Dashboard/operations-manager',
  'Operations User': '/Dashboard/operations-user',
  'Delivery Partner': '/Dashboard/delivery-partner',
};

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

export function isRoleFieldKey(value: string): value is RoleFieldKey {
  return [
    'employeeId', 'department', 'branchLocation', 'designation',
    'partnerId', 'companyName', 'vehicleNumber', 'operatingLocation',
  ].includes(value);
}
