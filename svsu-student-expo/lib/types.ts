export interface EntryRecord {
  id: string;
  entryTime: string;
  exitTime: string | null;
  vehicleNo: string | null;
  isTemporary: boolean;
  buildingId?: string | null;
  buildingName?: string | null;
  buildingCode?: string | null;
  building?: {
    id?: string;
    code: string;
    name: string;
  } | null;
  location?: string | null;
  type?: 'building' | 'gate';
}

export interface StudentProfile {
  id: string;
  name: string;
  course: string;
  semester: string;
  faculty: string | null;
  rollNo: string;
  email?: string | null;
  emailVerified?: boolean;
  vehicleNo: string;
  license: string | null;
  rcPhoto: string;
  idCardFront: string;
  idCardBack: string;
  profilePhoto: string | null;
  buildingId: string | null;
  lastLogin: string;
  createdAt: string;
  updatedAt: string;
  entries: EntryRecord[];
  secureQR?: string;
}

export interface RegisterFormData {
  name: string;
  course: string;
  semester: string;
  faculty: string;
  rollNo: string;
  email: string;
  password: string;
  vehicleNo: string;
  license: string;
  rcPhoto: string;
  idCardFront: string;
  idCardBack: string;
  profilePhoto: string;
  buildingId: string;
}
