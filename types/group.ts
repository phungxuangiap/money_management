export interface GroupMember {
  userId: string;
  email: string;
  displayName: string;
  role: 'admin' | 'member';
  joinedAt: Date;
  status: 'active' | 'pending' | 'inactive';
}

export interface Invitation {
  id: string;
  groupId: string;
  email: string;
  invitedBy: string;
  invitedByName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: Date;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  createdBy: string;
  createdByName: string;
  createdAt: Date;
  members: GroupMember[];
  totalExpense: number;
  currency: string;
}

export interface Expense {
  id: string;
  groupId: string;
  amount: number;
  description: string;
  category: string;
  paidBy: string;
  paidByName: string;
  splitAmong: string[]; // Array of user IDs
  date: number;
  createdAt: Date;
  settled: boolean;
}
