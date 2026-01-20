import { db } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import { Expense, Group } from '@/types/group';
import { useFocusEffect } from '@react-navigation/native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    updateDoc,
    where
} from 'firebase/firestore';
import React, { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams();
  const [group, setGroup] = useState<Group | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const { user } = useAuth();
  const router = useRouter();

  const loadGroup = async () => {
    try {
      const groupDoc = await getDoc(doc(db, 'groups', id as string));
      if (groupDoc.exists()) {
        setGroup({ id: groupDoc.id, ...groupDoc.data() } as Group);
      } else {
        Alert.alert('Lỗi', 'Không tìm thấy nhóm');
        router.back();
      }
    } catch (error) {
      console.error('Error loading group:', error);
      Alert.alert('Lỗi', 'Không thể tải thông tin nhóm');
    } finally {
      setLoading(false);
    }
  };

  const loadExpenses = async () => {
    try {
      const expensesRef = collection(db, 'expenses');
      const q = query(
        expensesRef,
        where('groupId', '==', id)
      );
      const snapshot = await getDocs(q);
      
      const expenseList: Expense[] = [];
      snapshot.forEach((doc) => {
        expenseList.push({ id: doc.id, ...doc.data() } as Expense);
      });
      
      // Sort by date in JavaScript instead of Firestore to avoid composite index
      expenseList.sort((a, b) => Number(b.date) - Number(a.date));
      
      setExpenses(expenseList);
    } catch (error) {
      console.error('Error loading expenses:', error);
    }
  };

  // Reload data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadGroup();
      loadExpenses();
    }, [id])
  );

  // Calculate balances for each member (only unsettled expenses)
  const calculateBalances = () => {
    if (!group) return [];

    const balances: { [userId: string]: number } = {};
    
    // Initialize balances
    group.members.forEach(member => {
      balances[member.userId] = 0;
    });

    // Calculate for each unsettled expense only
    expenses.filter(e => !e.settled).forEach(expense => {
      const shareAmount = expense.amount / expense.splitAmong.length;
      
      // Person who paid should receive money
      balances[expense.paidBy] += expense.amount;
      
      // People who share the expense should pay
      expense.splitAmong.forEach(userId => {
        balances[userId] -= shareAmount;
      });
    });

    return group.members.map(member => ({
      ...member,
      balance: balances[member.userId] || 0,
    })).sort((a, b) => b.balance - a.balance);
  };

  const balances = calculateBalances();

  const toggleSettled = async (expenseId: string, currentSettled: boolean) => {
    try {
      await updateDoc(doc(db, 'expenses', expenseId), {
        settled: !currentSettled,
      });
      
      // Update local state
      setExpenses(expenses.map(exp => 
        exp.id === expenseId ? { ...exp, settled: !currentSettled } : exp
      ));
      
      Alert.alert('Thành công', currentSettled ? 'Đã đánh dấu chưa thanh toán' : 'Đã đánh dấu đã thanh toán');
    } catch (error) {
      console.error('Error updating expense:', error);
      Alert.alert('Lỗi', 'Không thể cập nhật trạng thái');
    }
  };

  const activeExpenses = expenses.filter(e => !e.settled);
  const historyExpenses = expenses.filter(e => e.settled);
  const displayedExpenses = showHistory ? historyExpenses : activeExpenses;

  // Calculate total unsettled expenses
  const totalUnsettled = activeExpenses.reduce((sum, exp) => sum + exp.amount, 0);

  const isAdmin = group?.members.some(
    (m) => m.userId === user?.uid && m.role === 'admin'
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  if (!group) {
    return null;
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>← Quay lại</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{group.name}</Text>
        {group.description && (
          <Text style={styles.description}>{group.description}</Text>
        )}
      </View>

      {/* Group Stats */}
      <View style={styles.statsCard}>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Chi tiêu chưa thanh toán</Text>
          <Text style={styles.statValue}>
            {totalUnsettled.toLocaleString()} ₫
          </Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Thành viên</Text>
          <Text style={styles.statValue}>{group.members.length}</Text>
        </View>
      </View>

      {/* Members Section */}
      <View style={styles.section}>
        <TouchableOpacity
          style={styles.membersButton}
          onPress={() => router.push(`/group/${id}/members` as any)}
        >
          <View style={styles.membersButtonContent}>
            <View>
              <Text style={styles.membersButtonTitle}>Thành viên</Text>
              <Text style={styles.membersButtonSubtitle}>{group.members.length} người</Text>
            </View>
            <Text style={styles.membersButtonArrow}>→</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Balance Settlement Section */}
      <View style={styles.section}>
        <Text style={{...styles.sectionTitle, marginBottom: 16}}>Thanh toán</Text>
        {balances.map((member, index) => (
          <View key={index} style={styles.balanceCard}>
            <View style={styles.balanceInfo}>
              <Text style={styles.balanceName}>{member.displayName}</Text>
              <Text style={styles.balanceEmail}>{member.email}</Text>
            </View>
            <Text
              style={[
                styles.balanceAmount,
                member.balance > 0 && styles.balancePositive,
                member.balance < 0 && styles.balanceNegative,
              ]}
            >
              {member.balance > 0 ? '+' : ''}
              {member.balance.toLocaleString()} ₫
            </Text>
          </View>
        ))}
        <Text style={styles.balanceHint}>
          💡 Số dương: Được nhận lại | Số âm: Cần trả
        </Text>
      </View>

      {/* Expenses Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {showHistory ? `Lịch sử (${historyExpenses.length})` : `Chi tiêu (${activeExpenses.length})`}
          </Text>
          <View style={styles.headerButtons}>
            <TouchableOpacity
              style={[styles.toggleButton, !showHistory && styles.toggleButtonActive]}
              onPress={() => setShowHistory(false)}
            >
              <Text style={[styles.toggleButtonText, !showHistory && styles.toggleButtonTextActive]}>
                Hoạt động
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleButton, showHistory && styles.toggleButtonActive]}
              onPress={() => setShowHistory(true)}
            >
              <Text style={[styles.toggleButtonText, showHistory && styles.toggleButtonTextActive]}>
                Lịch sử
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.addExpenseButton}
              onPress={() => router.push(`/group/${id}/add-expense` as any)}
            >
              <Text style={styles.addExpenseText}>+ Thêm</Text>
            </TouchableOpacity>
          </View>
        </View>
        
        {displayedExpenses.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              {showHistory ? 'Chưa có chi tiêu đã thanh toán' : 'Chưa có chi tiêu nào'}
            </Text>
            <Text style={styles.emptyStateSubtext}>
              {showHistory ? 'Các chi tiêu đã thanh toán sẽ xuất hiện ở đây' : 'Bắt đầu thêm chi tiêu để theo dõi'}
            </Text>
          </View>
        ) : (
          displayedExpenses.map((expense) => {
            const paidByMember = group.members.find(m => m.userId === expense.paidBy);
            return (
              <TouchableOpacity
                key={expense.id}
                style={styles.expenseCard}
                onPress={() => router.push(`/group/${id}/expense/${expense.id}` as any)}
                activeOpacity={0.7}
              >
                <View style={styles.expenseHeader}>
                  <View style={styles.expenseHeaderLeft}>
                    <Text style={styles.expenseDescription}>{expense.description}</Text>
                    {expense.settled && (
                      <View style={styles.settledBadge}>
                        <Text style={styles.settledBadgeText}>✓ Đã thanh toán</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.expenseAmount}>
                    {expense.amount.toLocaleString()} ₫
                  </Text>
                </View>
                <View style={styles.expenseDetails}>
                  <Text style={styles.expenseInfo}>
                    Chi trả bởi: {paidByMember?.displayName || 'Unknown'}
                  </Text>
                  <Text style={styles.expenseInfo}>
                    Chia cho {expense.splitAmong.length} người
                  </Text>
                </View>
                <View style={styles.expenseFooter}>
                  <Text style={styles.expenseDate}>
                    {new Date(expense.date).toLocaleDateString('vi-VN', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                  <Text style={styles.viewDetailText}>Xem chi tiết →</Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    marginBottom: 16,
  },
  backText: {
    color: '#fff',
    fontSize: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#999',
    lineHeight: 20,
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    margin: 20,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: '#333',
    marginHorizontal: 16,
  },
  statLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  section: {
    padding: 20,
    paddingTop: 0,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  membersButton: {
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
    overflow: 'hidden',
  },
  membersButtonContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  membersButtonTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  membersButtonSubtitle: {
    fontSize: 14,
    color: '#999',
  },
  membersButtonArrow: {
    fontSize: 24,
    color: '#999',
  },
  inviteCard: {
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 12,
  },
  inviteInput: {
    backgroundColor: '#000',
    padding: 12,
    borderRadius: 6,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#333',
    color: '#fff',
    marginBottom: 12,
  },
  inviteButton: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#333',
    opacity: 0.6,
  },
  inviteButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
  inviteHint: {
    fontSize: 12,
    color: '#999',
    lineHeight: 18,
  },
  emptyState: {
    backgroundColor: '#1a1a1a',
    padding: 32,
    borderRadius: 8,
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
  },  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  toggleButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
  },
  toggleButtonActive: {
    backgroundColor: '#333',
    borderColor: '#fff',
  },
  toggleButtonText: {
    color: '#666',
    fontSize: 12,
    fontWeight: '600',
  },
  toggleButtonTextActive: {
    color: '#fff',
  },
  addExpenseButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  addExpenseText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '600',
  },
  expenseCard: {
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 12,
  },
  expenseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  expenseHeaderLeft: {
    flex: 1,
    marginRight: 12,
  },
  expenseDescription: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  settledBadge: {
    backgroundColor: '#4ade80',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  settledBadgeText: {
    fontSize: 10,
    color: '#000',
    fontWeight: '600',
  },
  expenseAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  expenseDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  expenseInfo: {
    fontSize: 14,
    color: '#999',
  },
  expenseFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  expenseDate: {
    fontSize: 12,
    color: '#666',
  },
  viewDetailText: {
    fontSize: 12,
    color: '#4ade80',
    fontWeight: '600',
  },
  balanceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 12,
  },
  balanceInfo: {
    flex: 1,
  },
  balanceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  balanceEmail: {
    fontSize: 14,
    color: '#999',
  },
  balanceAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  balancePositive: {
    color: '#4ade80',
  },
  balanceNegative: {
    color: '#f87171',
  },
  balanceHint: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: '#333',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  modalClose: {
    fontSize: 24,
    color: '#999',
    fontWeight: 'bold',
  },
  modalInput: {
    backgroundColor: '#000',
    padding: 12,
    borderRadius: 6,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#333',
    color: '#fff',
    marginBottom: 12,
  },
  modalHint: {
    fontSize: 12,
    color: '#999',
    lineHeight: 18,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancelButton: {
    flex: 1,
    backgroundColor: '#333',
    padding: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  modalCancelText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  modalSubmitButton: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  modalSubmitText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '600',
  },
});
