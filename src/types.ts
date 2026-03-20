export interface Service {
  name: string;
  price: number;
  description?: string;
}

export interface Business {
  id?: string;
  userId: string;
  name: string;
  serviceType: string;
  serviceAreas: string[];
  basePrices: {
    [key: string]: number;
  };
  services?: Service[];
  languages: string[];
  workingHours: string;
  address?: string;
  phone?: string;
  email?: string;
  logoUrl?: string;
  gstNumber?: string;
  gstRate?: number;
  whatsappConnected: boolean;
  connectionStatus?: "disconnected" | "connecting" | "connected";
  whatsappNumber?: string;
  aiSettings?: {
    personality: string;
    autoReply: boolean;
    tone: "professional" | "friendly" | "casual";
  };
  notificationSettings?: {
    email: boolean;
    push: boolean;
    whatsapp: boolean;
  };
  securitySettings?: {
    twoFactor: boolean;
  };
}

export interface Client {
  id?: string;
  userId: string;
  name: string;
  phone: string;
  address: string;
  totalJobs: number;
  totalRevenue: number;
  status?: "active" | "archived";
}

export interface Message {
  id?: string;
  userId: string;
  clientId: string;
  text: string;
  sender: "client" | "business" | "ai";
  source?: "whatsapp" | "sms" | "app";
  timestamp: any;
  isApproved?: boolean;
}

export interface Quote {
  id?: string;
  userId: string;
  clientId: string;
  clientName: string;
  serviceType: string;
  bedrooms: number;
  bathrooms: number;
  suburb: string;
  totalPrice: number;
  status: "draft" | "sent" | "confirmed" | "cancelled";
  date: any;
}

export interface Booking {
  id?: string;
  userId: string;
  clientId: string;
  clientName: string;
  address: string;
  serviceType: string;
  date: string;
  time: string;
  status: "scheduled" | "completed" | "cancelled";
  notes?: string;
  price?: number;
  paymentStatus?: "pending" | "paid";
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  onboarded: boolean;
}
