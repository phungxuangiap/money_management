import { db } from '@/config/firebase';
import { useAuth } from '@/context/AuthContext';
import { GroupMember, Invitation } from '@/types/group';
import { useRouter } from 'expo-router';
import {
    arrayUnion,
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    updateDoc,
    where,
} from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

export default function InvitationsScreen() {
  const [invitations, setInvitations] = useState<(Invitation & { groupName: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    loadInvitations();
  }, [user]);

  const loadInvitations = async () => {
    if (!user?.email) return;

    try {
      const invitationsRef = collection(db, 'invitations');
      const q = query(
        invitationsRef,
        where('email', '==', user.email),
        where('status', '==', 'pending')
      );
      const snapshot = await getDocs(q);

      const invitesWithGroupNames = await Promise.all(
        snapshot.docs.map(async (inviteDoc) => {
          const inviteData = { id: inviteDoc.id, ...inviteDoc.data() } as Invitation;
          
          // Get group name
          const groupDoc = await getDoc(doc(db, 'groups', inviteData.groupId));
          const groupName = groupDoc.exists() ? groupDoc.data().name : 'Unknown Group';
          
          return { ...inviteData, groupName };
        })
      );

      setInvitations(invitesWithGroupNames);
    } catch (error) {
      console.error('Error loading invitations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptInvite = async (invitation: Invitation & { groupName: string }) => {
    if (!user) return;

    setProcessing(invitation.id);
    try {
      // Add user to group members
      const newMember: GroupMember = {
        userId: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'User',
        role: 'member',
        joinedAt: new Date(),
        status: 'active',
      };

      await updateDoc(doc(db, 'groups', invitation.groupId), {
        members: arrayUnion(newMember),
      });

      // Update invitation status
      await updateDoc(doc(db, 'invitations', invitation.id), {
        status: 'accepted',
      });

      Alert.alert('Thành công', `Bạn đã tham gia nhóm "${invitation.groupName}"!`, [
        {
          text: 'Xem nhóm',
          onPress: () => router.push(`/group/${invitation.groupId}` as any),
        },
      ]);

      loadInvitations();
    } catch (error) {
      console.error('Error accepting invitation:', error);
      Alert.alert('Lỗi', 'Không thể chấp nhận lời mời. Vui lòng thử lại.');
    } finally {
      setProcessing(null);
    }
  };

  const handleDeclineInvite = async (invitation: Invitation) => {
    setProcessing(invitation.id);
    try {
      await updateDoc(doc(db, 'invitations', invitation.id), {
        status: 'declined',
      });

      Alert.alert('Đã từ chối', 'Bạn đã từ chối lời mời này.');
      loadInvitations();
    } catch (error) {
      console.error('Error declining invitation:', error);
      Alert.alert('Lỗi', 'Không thể từ chối lời mời. Vui lòng thử lại.');
    } finally {
      setProcessing(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>← Quay lại</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Lời mời tham gia nhóm</Text>
      </View>

      <ScrollView style={styles.content}>
        {invitations.length > 0 ? (
          invitations.map((invitation) => (
            <View key={invitation.id} style={styles.invitationCard}>
              <View style={styles.invitationHeader}>
                <Text style={styles.groupName}>{invitation.groupName}</Text>
                <Text style={styles.invitedBy}>
                  Được mời bởi {invitation.invitedByName}
                </Text>
              </View>

              <View style={styles.actionButtons}>
                <TouchableOpacity
                  style={[styles.button, styles.acceptButton]}
                  onPress={() => handleAcceptInvite(invitation)}
                  disabled={processing === invitation.id}
                >
                  {processing === invitation.id ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <Text style={styles.acceptButtonText}>Chấp nhận</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.button, styles.declineButton]}
                  onPress={() => handleDeclineInvite(invitation)}
                  disabled={processing === invitation.id}
                >
                  <Text style={styles.declineButtonText}>Từ chối</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>Không có lời mời nào</Text>
            <Text style={styles.emptyStateSubtext}>
              Bạn chưa có lời mời tham gia nhóm nào
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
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
  },
  content: {
    flex: 1,
    padding: 20,
  },
  invitationCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  invitationHeader: {
    marginBottom: 16,
  },
  groupName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  invitedBy: {
    fontSize: 14,
    color: '#999',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  acceptButton: {
    backgroundColor: '#fff',
  },
  acceptButtonText: {
    color: '#000',
    fontWeight: '600',
  },
  declineButton: {
    backgroundColor: '#2a2a2a',
    borderWidth: 1,
    borderColor: '#333',
  },
  declineButtonText: {
    color: '#999',
    fontWeight: '600',
  },
  emptyState: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 48,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
    marginTop: 40,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
});
