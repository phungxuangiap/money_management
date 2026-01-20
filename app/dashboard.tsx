import { db } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import { Expense, Group } from '@/types/group';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { collection, getDocs, query, where } from 'firebase/firestore';
import React, { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

export default function DashboardScreen() {
  const { user, signOut } = useAuth();
  useProtectedRoute();
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [userBalances, setUserBalances] = useState<{ [groupId: string]: number }>({});

  const loadUserGroups = useCallback(async () => {
    if (!user) return;

    setLoadingGroups(true);
    try {
      const groupsRef = collection(db, 'groups');
      
      // Get all groups and filter by membership
      const querySnapshot = await getDocs(groupsRef);
      
      const userGroups: Group[] = [];
      querySnapshot.forEach((doc) => {
        const groupData = { id: doc.id, ...doc.data() } as Group;
        
        // Check if user is a member (either creator or invited member)
        const isMember = groupData.members?.some(
          (m) => m.userId === user.uid && m.status === 'active'
        );
        
        if (isMember) {
          userGroups.push(groupData);
        }
      });
      
      setGroups(userGroups);
      
      // Calculate user balance for each group
      const balances: { [groupId: string]: number } = {};
      
      for (const group of userGroups) {
        // Load unsettled expenses for this group
        const expensesRef = collection(db, 'expenses');
        const q = query(
          expensesRef,
          where('groupId', '==', group.id),
          where('settled', '==', false)
        );
        const expensesSnapshot = await getDocs(q);
        
        let balance = 0;
        expensesSnapshot.forEach((doc) => {
          const expense = doc.data() as Expense;
          const shareAmount = expense.amount / expense.splitAmong.length;
          
          // If user paid, they should receive
          if (expense.paidBy === user.uid) {
            balance += expense.amount;
          }
          
          // If user is in splitAmong, they should pay
          if (expense.splitAmong.includes(user.uid)) {
            balance -= shareAmount;
          }
        });
        
        balances[group.id] = balance;
      }
      
      setUserBalances(balances);
    } catch (error) {
      console.error('Error loading groups:', error);
    } finally {
      setLoadingGroups(false);
    }
  }, [user]);

  // Reload groups when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadUserGroups();
    }, [loadUserGroups])
  );

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  // Calculate total balance across all groups
  const totalBalance = Object.values(userBalances).reduce((sum, balance) => sum + balance, 0);
  const totalPositive = Object.values(userBalances).filter(b => b > 0).reduce((sum, b) => sum + b, 0);
  const totalNegative = Object.values(userBalances).filter(b => b < 0).reduce((sum, b) => sum + b, 0);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Xin chào,</Text>
          <Text style={styles.userName}>{user?.displayName || 'User'}</Text>
        </View>
        <TouchableOpacity onPress={handleSignOut} style={styles.logoutButton}>
          <Text style={styles.logoutText}>Đăng xuất</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {/* Invitations Badge */}
        <TouchableOpacity
          style={styles.invitationsBanner}
          onPress={() => router.push('/invitations')}
        >
          <Text style={styles.invitationsText}>📧 Kiểm tra lời mời tham gia nhóm</Text>
          <Text style={styles.invitationsArrow}>→</Text>
        </TouchableOpacity>

        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Tổng số dư từ nhóm</Text>
          <Text style={[
            styles.balanceAmount,
            totalBalance > 0 && { color: '#4ade80' },
            totalBalance < 0 && { color: '#f87171' },
          ]}>
            {totalBalance > 0 ? '+' : ''}{totalBalance.toLocaleString()} ₫
          </Text>
          <View style={styles.balanceDetails}>
            <View style={styles.balanceItem}>
              <Text style={styles.balanceDetailLabel}>Được nhận</Text>
              <Text style={styles.incomeText}>+{totalPositive.toLocaleString()} ₫</Text>
            </View>
            <View style={styles.balanceItem}>
              <Text style={styles.balanceDetailLabel}>Cần trả</Text>
              <Text style={styles.expenseText}>{totalNegative.toLocaleString()} ₫</Text>
            </View>
          </View>
        </View>

     

        {/* Groups Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Nhóm chi tiêu</Text>
            <TouchableOpacity onPress={() => router.push('/create-group')}>
              <Text style={styles.createGroupText}>+ Tạo nhóm</Text>
            </TouchableOpacity>
          </View>
          
          {loadingGroups ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color="#fff" />
            </View>
          ) : groups.length > 0 ? (
            groups.map((group) => {
              const balance = userBalances[group.id] || 0;
              return (
                <TouchableOpacity
                  key={group.id}
                  style={styles.groupCard}
                  onPress={() => router.push(`/group/${group.id}` as any)}
                >
                  <View style={styles.groupInfo}>
                    <Text style={styles.groupName}>{group.name}</Text>
                    <Text style={styles.groupMembers}>
                      👥 {group.members.length} thành viên
                    </Text>
                  </View>
                  <View style={styles.groupStats}>
                    <Text style={[
                      styles.groupAmount,
                      balance > 0 && styles.positiveBalance,
                      balance < 0 && styles.negativeBalance,
                    ]}>
                      {balance > 0 ? '+' : ''}{balance.toLocaleString()} ₫
                    </Text>
                    <Text style={styles.groupLabel}>
                      {balance > 0 ? 'Được nhận' : balance < 0 ? 'Cần trả' : 'Đã thanh toán'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>Chưa có nhóm nào</Text>
              <Text style={styles.emptyStateSubtext}>
                Tạo nhóm để quản lý chi tiêu chung với bạn bè
              </Text>
            </View>
          )}
        </View>

       
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#1a1a1a',
  },
  greeting: {
    fontSize: 14,
    color: '#999',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 4,
  },
  logoutButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#333',
  },
  logoutText: {
    color: '#fff',
    fontSize: 14,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  invitationsBanner: {
    backgroundColor: '#1a1a1a',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#333',
  },
  invitationsText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  invitationsArrow: {
    color: '#fff',
    fontSize: 16,
  },
  balanceCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#333',
  },
  balanceLabel: {
    fontSize: 14,
    color: '#999',
    marginBottom: 8,
  },
  balanceAmount: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 20,
  },
  balanceDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  balanceItem: {
    flex: 1,
  },
  balanceDetailLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  incomeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4CAF50',
  },
  expenseText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F44336',
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
  },
  seeAllText: {
    fontSize: 14,
    color: '#999',
  },
  createGroupText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
  },
  loadingContainer: {
    padding: 32,
    alignItems: 'center',
  },
  groupCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  groupInfo: {
    flex: 1,
  },
  groupName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  groupMembers: {
    fontSize: 14,
    color: '#999',
  },
  groupStats: {
    alignItems: 'flex-end',
  },
  groupAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 2,
  },
  positiveBalance: {
    color: '#4ade80',
  },
  negativeBalance: {
    color: '#f87171',
  },
  groupLabel: {
    fontSize: 12,
    color: '#999',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  actionIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  actionText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },
  emptyState: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  emptyStateText: {
    fontSize: 16,
    color: '#fff',
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
});
