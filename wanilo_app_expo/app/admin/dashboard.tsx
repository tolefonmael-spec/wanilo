import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert,
  Image, ActivityIndicator, RefreshControl, TextInput, Modal, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/services/supabase';
import { driverService } from '@/services/driverService';
import { DriverApplication, Profile } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatDate } from '@/utils';

type MainTab = 'accounts' | 'drivers';
type DriverFilter = 'all' | 'pending' | 'approved' | 'rejected';

const DRIVER_CFG = {
  pending:  { label: 'En attente', color: Colors.warning,  bg: Colors.warningLight,  icon: 'time-outline' as const },
  approved: { label: 'Approuvé',   color: Colors.success,  bg: Colors.successLight,  icon: 'checkmark-circle-outline' as const },
  rejected: { label: 'Refusé',     color: Colors.error,    bg: Colors.errorLight,    icon: 'close-circle-outline' as const } };

const ADMIN_ID = null;

export default function AdminDashboard() {
  const router = useRouter();

  // Tabs
  const [mainTab, setMainTab] = useState<MainTab>('accounts');

  // Comptes utilisateurs
  const [accounts, setAccounts] = useState<Profile[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);

  // Demandes conducteurs
  const [apps, setApps] = useState<DriverApplication[]>([]);
  const [driverFilter, setDriverFilter] = useState<DriverFilter>('pending');
  const [loadingApps, setLoadingApps] = useState(true);
  const [newCount, setNewCount] = useState(0);

  // Common
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState(false);

  // Modals
  const [selectedApp, setSelectedApp] = useState<DriverApplication | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<Profile | null>(null);
  const [showReject, setShowReject] = useState(false);
  const [showMessage, setShowMessage] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [adminMessage, setAdminMessage] = useState('');
  const [zoomImage, setZoomImage] = useState<string | null>(null);

  const realtimeRef = useRef<(() => void) | null>(null);

  // ---- Charger les comptes ----
  const loadAccounts = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setAccounts((data ?? []) as Profile[]);
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de charger les comptes.');
    } finally { setLoadingAccounts(false); }
  };

  // ---- Charger les demandes conducteurs ----
  const loadApps = async () => {
    try {
      const data = await driverService.getAllApplications();
      setApps(data);
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de charger les demandes conducteurs.');
    } finally { setLoadingApps(false); }
  };

  useEffect(() => {
    loadAccounts();
    loadApps();

    // Temps réel : nouvelles demandes conducteurs
    realtimeRef.current = driverService.subscribeToAllApplications((updated) => {
      setApps((prev) => {
        const exists = prev.find((a) => a.id === updated.id);
        if (!exists) { setNewCount((c) => c + 1); return [updated, ...prev]; }
        return prev.map((a) => a.id === updated.id ? updated : a);
      });
      setSelectedApp((s) => s?.id === updated.id ? updated : s);
    });

    // Temps réel : nouveaux comptes
    const accountChannel = supabase
      .channel('admin_accounts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        loadAccounts();
      })
      .subscribe();

    return () => {
      realtimeRef.current?.();
      supabase.removeChannel(accountChannel);
    };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadAccounts(), loadApps()]);
    setRefreshing(false);
    setNewCount(0);
  };

  // ---- Actions comptes ----
  const handleActivateAccount = (profile: Profile) => {
    Alert.alert('Activer le compte', `Activer le compte de ${profile.first_name} ${profile.last_name} ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: '✅ Activer', onPress: async () => {
        setActing(true);
        try {
          await supabase.rpc('admin_activate_account', { p_user_id: profile.id });
          await loadAccounts();
          setSelectedAccount(null);
          Alert.alert('Activé', 'Le compte a été activé.');
        } catch (e) {
          Alert.alert('Erreur', e instanceof Error ? e.message : 'Échec');
        } finally { setActing(false); }
      }},
    ]);
  };

  const handleSuspendAccount = (profile: Profile) => {
    Alert.alert('Suspendre le compte', `Suspendre ${profile.first_name} ${profile.last_name} ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: '🚫 Suspendre', style: 'destructive', onPress: async () => {
        setActing(true);
        try {
          await supabase.rpc('admin_suspend_account', { p_user_id: profile.id, p_reason: 'Décision administrative' });
          await loadAccounts();
          setSelectedAccount(null);
        } catch (e) {
          Alert.alert('Erreur', e instanceof Error ? e.message : 'Échec');
        } finally { setActing(false); }
      }},
    ]);
  };

  // ---- Actions demandes conducteurs ----
  const handleApproveDriver = () => {
    if (!selectedApp) return;
    Alert.alert('Approuver', `Approuver le dossier de ${selectedApp.user?.first_name} ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: '✅ Approuver', onPress: async () => {
        setActing(true);
        try {
          await driverService.approveApplication(selectedApp.id, ADMIN_ID);
          setSelectedApp(null);
        } catch (e) { Alert.alert('Erreur', e instanceof Error ? e.message : 'Échec'); }
        finally { setActing(false); }
      }},
    ]);
  };

  const handleRejectDriver = async () => {
    if (!rejectReason.trim()) { Alert.alert('Motif requis'); return; }
    setActing(true);
    try {
      await driverService.rejectApplication(selectedApp!.id, ADMIN_ID, rejectReason);
      setShowReject(false); setRejectReason(''); setSelectedApp(null);
    } catch (e) { Alert.alert('Erreur', e instanceof Error ? e.message : 'Échec'); }
    finally { setActing(false); }
  };

  const handleSendMessage = async () => {
    if (!adminMessage.trim()) { Alert.alert('Message vide'); return; }
    setActing(true);
    try {
      await driverService.sendMessageToApplicant(selectedApp!.id, adminMessage);
      setShowMessage(false); setAdminMessage('');
      Alert.alert('Envoyé', 'L\'utilisateur a été notifié.');
    } catch (e) { Alert.alert('Erreur', e instanceof Error ? e.message : 'Échec'); }
    finally { setActing(false); }
  };

  // ---- Filtres ----
  const filteredAccounts = accounts.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return a.first_name?.toLowerCase().includes(q) ||
      a.last_name?.toLowerCase().includes(q) ||
      a.email?.toLowerCase().includes(q) ||
      a.phone?.includes(q);
  });

  const filteredApps = apps.filter((a) => {
    if (driverFilter !== 'all' && a.status !== driverFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const u = a.user;
    return u?.first_name?.toLowerCase().includes(q) ||
      u?.last_name?.toLowerCase().includes(q) ||
      u?.email?.toLowerCase().includes(q) ||
      a.vehicle_plate?.toLowerCase().includes(q);
  });

  const accountCounts = {
    total: accounts.length,
    pending: accounts.filter((a) => a.account_status === 'pending_validation').length,
    active: accounts.filter((a) => a.account_status === 'active').length,
    suspended: accounts.filter((a) => a.account_status === 'suspended').length };

  const driverCounts = {
    all: apps.length,
    pending: apps.filter((a) => a.status === 'pending').length,
    approved: apps.filter((a) => a.status === 'approved').length,
    rejected: apps.filter((a) => a.status === 'rejected').length };

  // ---- Render compte ----
  const renderAccount = ({ item }: { item: Profile }) => {
    const statusColor = item.account_status === 'active' ? Colors.success
      : item.account_status === 'suspended' ? Colors.error : Colors.warning;
    const statusLabel = item.account_status === 'active' ? 'Actif'
      : item.account_status === 'suspended' ? 'Suspendu' : 'En attente';
    return (
      <TouchableOpacity style={s.card} onPress={() => setSelectedAccount(item)} activeOpacity={0.85}>
        <View style={s.cardRow}>
          {item.avatar_url
            ? <Image source={{ uri: item.avatar_url }} style={s.avatar} />
            : <View style={s.avatarFb}><Text style={s.avatarFbText}>{(item.first_name?.[0] ?? '?').toUpperCase()}</Text></View>
          }
          <View style={s.cardBody}>
            <Text style={s.cardName}>{item.first_name} {item.last_name}</Text>
            <Text style={s.cardMeta}>{item.email}</Text>
            <Text style={s.cardMeta}>{item.phone ?? 'Pas de téléphone'}</Text>
            <View style={s.badgeRow}>
              <View style={[s.badge, { backgroundColor: `${statusColor}20` }]}>
                <Text style={[s.badgeText, { color: statusColor }]}>{statusLabel}</Text>
              </View>
              <View style={[s.badge, { backgroundColor: Colors.gray100 }]}>
                <Text style={[s.badgeText, { color: Colors.gray500 }]}>{item.role}</Text>
              </View>
            </View>
          </View>
          <View style={s.cardRight}>
            <Text style={s.cardDate}>{formatDate(item.created_at)}</Text>
            <Ionicons name="chevron-forward" size={16} color={Colors.gray400} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // ---- Render demande conducteur ----
  const renderApp = ({ item }: { item: DriverApplication }) => {
    const cfg = DRIVER_CFG[item.status];
    const u = item.user;
    return (
      <TouchableOpacity style={s.card} onPress={() => setSelectedApp(item)} activeOpacity={0.85}>
        <View style={s.cardRow}>
          {u?.avatar_url
            ? <Image source={{ uri: u.avatar_url }} style={s.avatar} />
            : <View style={s.avatarFb}><Text style={s.avatarFbText}>{(u?.first_name?.[0] ?? '?').toUpperCase()}</Text></View>
          }
          <View style={s.cardBody}>
            <Text style={s.cardName}>{u?.first_name} {u?.last_name}</Text>
            <Text style={s.cardMeta}>{u?.email}</Text>
            <Text style={s.cardMeta}>{u?.phone}</Text>
            <View style={s.badgeRow}>
              <View style={[s.badge, { backgroundColor: cfg.bg }]}>
                <Ionicons name={cfg.icon} size={11} color={cfg.color} />
                <Text style={[s.badgeText, { color: cfg.color }]}>{cfg.label}</Text>
              </View>
              {item.vehicle_plate && (
                <View style={[s.badge, { backgroundColor: Colors.gray100 }]}>
                  <Text style={[s.badgeText, { color: Colors.gray500 }]}>🚗 {item.vehicle_plate}</Text>
                </View>
              )}
            </View>
          </View>
          <View style={s.cardRight}>
            <Text style={s.cardDate}>{formatDate(item.created_at)}</Text>
            <Ionicons name="chevron-forward" size={16} color={Colors.gray400} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle}>Dashboard Admin</Text>
          <Text style={s.headerSub}>Wanilo — Espace administrateur</Text>
        </View>
        <View style={s.headerRight}>
          {newCount > 0 && (
            <View style={s.newBadge}><Text style={s.newBadgeText}>+{newCount}</Text></View>
          )}
          <TouchableOpacity onPress={() => router.replace('/onboarding')} style={s.logoutBtn}>
            <Ionicons name="log-out-outline" size={22} color={Colors.error} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Main tabs */}
      <View style={s.mainTabs}>
        <TouchableOpacity
          style={[s.mainTab, mainTab === 'accounts' && s.mainTabActive]}
          onPress={() => setMainTab('accounts')}>
          <Ionicons name="people-outline" size={18} color={mainTab === 'accounts' ? Colors.primary : Colors.gray400} />
          <Text style={[s.mainTabText, mainTab === 'accounts' && { color: Colors.primary }]}>
            Comptes {accountCounts.pending > 0 && `(${accountCounts.pending} ⏳)`}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.mainTab, mainTab === 'drivers' && s.mainTabActive]}
          onPress={() => setMainTab('drivers')}>
          <Ionicons name="car-outline" size={18} color={mainTab === 'drivers' ? Colors.primary : Colors.gray400} />
          <Text style={[s.mainTabText, mainTab === 'drivers' && { color: Colors.primary }]}>
            Conducteurs {driverCounts.pending > 0 && `(${driverCounts.pending} ⏳)`}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      {mainTab === 'accounts' ? (
        <View style={s.stats}>
          {[
            { k: 'total', label: 'Total', color: Colors.primary },
            { k: 'pending', label: 'En attente', color: Colors.warning },
            { k: 'active', label: 'Actifs', color: Colors.success },
            { k: 'suspended', label: 'Suspendus', color: Colors.error },
          ].map(({ k, label, color }) => (
            <View key={k} style={s.statCard}>
              <Text style={[s.statCount, { color }]}>{accountCounts[k as keyof typeof accountCounts]}</Text>
              <Text style={s.statLabel}>{label}</Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={s.driverTabs}>
          {(['all', 'pending', 'approved', 'rejected'] as DriverFilter[]).map((k) => {
            const labels = { all: 'Tous', pending: 'En attente', approved: 'Approuvés', rejected: 'Refusés' };
            const colors = { all: Colors.primary, pending: Colors.warning, approved: Colors.success, rejected: Colors.error };
            return (
              <TouchableOpacity key={k}
                style={[s.driverTab, driverFilter === k && { borderBottomColor: colors[k], borderBottomWidth: 2 }]}
                onPress={() => setDriverFilter(k)}>
                <Text style={[s.driverTabCount, { color: driverFilter === k ? colors[k] : Colors.gray400 }]}>
                  {driverCounts[k]}
                </Text>
                <Text style={[s.driverTabLabel, { color: driverFilter === k ? colors[k] : Colors.gray400 }]}>
                  {labels[k]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Search */}
      <View style={s.searchBox}>
        <Ionicons name="search-outline" size={16} color={Colors.gray400} />
        <TextInput style={s.searchInput} placeholder="Rechercher..."
          placeholderTextColor={Colors.gray400} value={search} onChangeText={setSearch} />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={16} color={Colors.gray400} />
          </TouchableOpacity>
        )}
      </View>

      {/* List */}
      {mainTab === 'accounts' ? (
        loadingAccounts
          ? <View style={s.center}><ActivityIndicator color={Colors.primary} size="large" /></View>
          : <FlatList
              data={filteredAccounts}
              keyExtractor={(i) => i.id}
              renderItem={renderAccount}
              contentContainerStyle={{ padding: Spacing.md, paddingBottom: 40 }}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
              ListEmptyComponent={
                <View style={s.center}>
                  <Ionicons name="people-outline" size={52} color={Colors.gray300} />
                  <Text style={{ color: Colors.textSecondary, marginTop: 12 }}>Aucun compte trouvé</Text>
                </View>
              }
            />
      ) : (
        loadingApps
          ? <View style={s.center}><ActivityIndicator color={Colors.primary} size="large" /></View>
          : <FlatList
              data={filteredApps}
              keyExtractor={(i) => i.id}
              renderItem={renderApp}
              contentContainerStyle={{ padding: Spacing.md, paddingBottom: 40 }}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
              ListEmptyComponent={
                <View style={s.center}>
                  <Ionicons name="car-outline" size={52} color={Colors.gray300} />
                  <Text style={{ color: Colors.textSecondary, marginTop: 12 }}>
                    {driverFilter === 'pending' ? 'Aucune demande en attente' : 'Aucune demande trouvée'}
                  </Text>
                </View>
              }
            />
      )}

      {/* === MODAL DÉTAIL COMPTE === */}
      <Modal visible={!!selectedAccount} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSelectedAccount(null)}>
        {selectedAccount && (
          <ScrollView style={s.modal} contentContainerStyle={s.modalContent}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Profil utilisateur</Text>
              <TouchableOpacity onPress={() => setSelectedAccount(null)}>
                <Ionicons name="close" size={24} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Status */}
            {(() => {
              const color = selectedAccount.account_status === 'active' ? Colors.success
                : selectedAccount.account_status === 'suspended' ? Colors.error : Colors.warning;
              const label = selectedAccount.account_status === 'active' ? 'Compte actif'
                : selectedAccount.account_status === 'suspended' ? 'Compte suspendu' : 'En attente de validation';
              return (
                <View style={[s.statusBanner, { backgroundColor: `${color}20`, borderColor: color }]}>
                  <Text style={[s.statusBannerText, { color }]}>{label}</Text>
                </View>
              );
            })()}

            <View style={s.section}>
              {[
                ['Nom', `${selectedAccount.first_name} ${selectedAccount.last_name}`],
                ['Email', selectedAccount.email],
                ['Téléphone', selectedAccount.phone ?? '—'],
                ['Rôle', selectedAccount.role],
                ['Genre', selectedAccount.gender ?? '—'],
                ['Date de naissance', selectedAccount.date_of_birth ?? '—'],
                ['Adresse', selectedAccount.address ? `${selectedAccount.address}, ${selectedAccount.city ?? ''}` : '—'],
                ['Activité', selectedAccount.occupation ?? '—'],
                ['Inscrit le', formatDate(selectedAccount.created_at)],
              ].map(([label, val]) => (
                <View key={label} style={s.detailRow}>
                  <Text style={s.detailLabel}>{label}</Text>
                  <Text style={s.detailVal}>{val}</Text>
                </View>
              ))}
            </View>

            {/* Photo de profil */}
            {selectedAccount.avatar_url && (
              <>
                <Text style={s.docLabel}>Photo de profil</Text>
                <TouchableOpacity onPress={() => setZoomImage(selectedAccount.avatar_url!)}>
                  <Image source={{ uri: selectedAccount.avatar_url }} style={s.docImg} resizeMode="cover" />
                  <Text style={s.docHint}>Appuyer pour agrandir</Text>
                </TouchableOpacity>
              </>
            )}

            {/* Pièce d'identité */}
            {selectedAccount.id_document_url && (
              <>
                <Text style={[s.docLabel, { marginTop: Spacing.md }]}>CIP / CNI</Text>
                <TouchableOpacity onPress={() => setZoomImage(selectedAccount.id_document_url!)}>
                  <Image source={{ uri: selectedAccount.id_document_url }} style={s.docImg} resizeMode="cover" />
                  <Text style={s.docHint}>Appuyer pour agrandir</Text>
                </TouchableOpacity>
              </>
            )}

            {/* Actions */}
            <View style={s.actions}>
              {selectedAccount.account_status === 'pending_validation' && (
                <TouchableOpacity style={s.approveBtn}
                  onPress={() => handleActivateAccount(selectedAccount)} disabled={acting}>
                  {acting ? <ActivityIndicator color={Colors.white} size="small" />
                    : <><Ionicons name="checkmark-circle" size={20} color={Colors.white} />
                        <Text style={s.actionText}>Activer le compte</Text></>}
                </TouchableOpacity>
              )}
              {selectedAccount.account_status === 'active' && (
                <TouchableOpacity style={s.rejectBtn}
                  onPress={() => handleSuspendAccount(selectedAccount)} disabled={acting}>
                  <Ionicons name="ban-outline" size={20} color={Colors.white} />
                  <Text style={s.actionText}>Suspendre</Text>
                </TouchableOpacity>
              )}
              {selectedAccount.account_status === 'suspended' && (
                <TouchableOpacity style={s.approveBtn}
                  onPress={() => handleActivateAccount(selectedAccount)} disabled={acting}>
                  <Ionicons name="refresh-outline" size={20} color={Colors.white} />
                  <Text style={s.actionText}>Réactiver</Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>
        )}
      </Modal>

      {/* === MODAL DÉTAIL DEMANDE CONDUCTEUR === */}
      <Modal visible={!!selectedApp} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSelectedApp(null)}>
        {selectedApp && (
          <ScrollView style={s.modal} contentContainerStyle={s.modalContent}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Dossier conducteur</Text>
              <TouchableOpacity onPress={() => setSelectedApp(null)}>
                <Ionicons name="close" size={24} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={[s.statusBanner, { backgroundColor: DRIVER_CFG[selectedApp.status].bg, borderColor: DRIVER_CFG[selectedApp.status].color }]}>
              <Ionicons name={DRIVER_CFG[selectedApp.status].icon} size={18} color={DRIVER_CFG[selectedApp.status].color} />
              <Text style={[s.statusBannerText, { color: DRIVER_CFG[selectedApp.status].color }]}>
                {DRIVER_CFG[selectedApp.status].label}
                {selectedApp.reviewed_at ? ` — ${formatDate(selectedApp.reviewed_at)}` : ''}
              </Text>
            </View>

            <View style={s.section}>
              <Text style={s.sectionTitle}>👤 Identité</Text>
              {[
                ['Nom', `${selectedApp.user?.first_name} ${selectedApp.user?.last_name}`],
                ['Email', selectedApp.user?.email ?? '—'],
                ['Téléphone', selectedApp.user?.phone ?? '—'],
                ['Adresse', selectedApp.user?.address ? `${selectedApp.user.address}, ${selectedApp.user.city ?? ''}` : '—'],
                ['Activité', selectedApp.user?.occupation ?? '—'],
              ].map(([label, val]) => (
                <View key={label} style={s.detailRow}>
                  <Text style={s.detailLabel}>{label}</Text>
                  <Text style={s.detailVal}>{val}</Text>
                </View>
              ))}
            </View>

            <View style={s.section}>
              <Text style={s.sectionTitle}>🚗 Véhicule</Text>
              {[
                ['Type', selectedApp.vehicle_type ?? '—'],
                ['Plaque', selectedApp.vehicle_plate ?? '—'],
                ['Description', selectedApp.vehicle_description ?? '—'],
              ].map(([label, val]) => (
                <View key={label} style={s.detailRow}>
                  <Text style={s.detailLabel}>{label}</Text>
                  <Text style={[s.detailVal, label === 'Plaque' && { fontWeight: '800', fontSize: 16 }]}>{val}</Text>
                </View>
              ))}
            </View>

            <Text style={s.sectionTitle}>📄 Documents</Text>
            <Text style={s.docLabel}>Pièce d'identité</Text>
            <TouchableOpacity onPress={() => setZoomImage(selectedApp.id_document_url)}>
              <Image source={{ uri: selectedApp.id_document_url }} style={s.docImg} resizeMode="cover" />
              <Text style={s.docHint}>Agrandir</Text>
            </TouchableOpacity>
            <Text style={[s.docLabel, { marginTop: Spacing.md }]}>Selfie avec pièce d'identité</Text>
            <TouchableOpacity onPress={() => setZoomImage(selectedApp.selfie_url)}>
              <Image source={{ uri: selectedApp.selfie_url }} style={s.docImg} resizeMode="cover" />
              <Text style={s.docHint}>Agrandir</Text>
            </TouchableOpacity>
            {selectedApp.user?.avatar_url && (
              <>
                <Text style={[s.docLabel, { marginTop: Spacing.md }]}>Photo de profil</Text>
                <TouchableOpacity onPress={() => setZoomImage(selectedApp.user!.avatar_url!)}>
                  <Image source={{ uri: selectedApp.user.avatar_url }} style={[s.docImg, { height: 220 }]} resizeMode="cover" />
                </TouchableOpacity>
              </>
            )}

            {selectedApp.admin_message && (
              <View style={s.adminMsgBox}>
                <Ionicons name="chatbubble-outline" size={16} color={Colors.primary} />
                <Text style={s.adminMsgText}>Message envoyé : {selectedApp.admin_message}</Text>
              </View>
            )}
            {selectedApp.rejection_reason && (
              <View style={s.rejBox}>
                <Text style={s.rejLabel}>Motif de refus :</Text>
                <Text style={s.rejText}>{selectedApp.rejection_reason}</Text>
              </View>
            )}

            {selectedApp.status === 'pending' && (
              <View style={s.actions}>
                <TouchableOpacity style={s.approveBtn} onPress={handleApproveDriver} disabled={acting}>
                  {acting ? <ActivityIndicator color={Colors.white} size="small" />
                    : <><Ionicons name="checkmark-circle" size={20} color={Colors.white} />
                        <Text style={s.actionText}>Approuver</Text></>}
                </TouchableOpacity>
                <TouchableOpacity style={s.messageBtn} onPress={() => setShowMessage(true)} disabled={acting}>
                  <Ionicons name="chatbubble-outline" size={20} color={Colors.primary} />
                  <Text style={[s.actionText, { color: Colors.primary }]}>Demander correction</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.rejectBtn} onPress={() => setShowReject(true)} disabled={acting}>
                  <Ionicons name="close-circle" size={20} color={Colors.white} />
                  <Text style={s.actionText}>Refuser</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        )}
      </Modal>

      {/* === MODAL REFUS === */}
      <Modal visible={showReject} transparent animationType="fade" onRequestClose={() => setShowReject(false)}>
        <View style={s.overlay}>
          <View style={s.smallModal}>
            <Text style={s.smallModalTitle}>Motif du refus</Text>
            <TextInput style={s.textarea} multiline numberOfLines={4} textAlignVertical="top"
              placeholder="Ex: Photo d'identité illisible..." placeholderTextColor={Colors.gray400}
              value={rejectReason} onChangeText={setRejectReason} />
            <View style={s.modalBtns}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => { setShowReject(false); setRejectReason(''); }}>
                <Text style={{ color: Colors.textSecondary, fontWeight: '600' }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.confirmRejectBtn} onPress={handleRejectDriver} disabled={acting}>
                {acting ? <ActivityIndicator color={Colors.white} size="small" />
                  : <Text style={{ color: Colors.white, fontWeight: '700' }}>Refuser</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* === MODAL MESSAGE === */}
      <Modal visible={showMessage} transparent animationType="fade" onRequestClose={() => setShowMessage(false)}>
        <View style={s.overlay}>
          <View style={s.smallModal}>
            <Text style={s.smallModalTitle}>Demander une correction</Text>
            <Text style={s.smallModalSub}>L'utilisateur recevra ce message et pourra re-soumettre.</Text>
            <TextInput style={s.textarea} multiline numberOfLines={4} textAlignVertical="top"
              placeholder="Ex: Votre photo de CNI est floue..." placeholderTextColor={Colors.gray400}
              value={adminMessage} onChangeText={setAdminMessage} />
            <View style={s.modalBtns}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => { setShowMessage(false); setAdminMessage(''); }}>
                <Text style={{ color: Colors.textSecondary, fontWeight: '600' }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.confirmRejectBtn, { backgroundColor: Colors.primary }]} onPress={handleSendMessage} disabled={acting}>
                {acting ? <ActivityIndicator color={Colors.white} size="small" />
                  : <Text style={{ color: Colors.white, fontWeight: '700' }}>Envoyer</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* === ZOOM IMAGE === */}
      <Modal visible={!!zoomImage} transparent animationType="fade" onRequestClose={() => setZoomImage(null)}>
        <TouchableOpacity style={s.zoomOverlay} onPress={() => setZoomImage(null)} activeOpacity={1}>
          {zoomImage && <Image source={{ uri: zoomImage }} style={s.zoomedImg} resizeMode="contain" />}
          <Text style={{ color: 'rgba(255,255,255,0.5)', marginTop: 16, fontSize: 13 }}>Appuyer pour fermer</Text>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  headerTitle: { fontSize: Typography.fontSize.xl, fontWeight: '800', color: Colors.textPrimary },
  headerSub: { fontSize: 12, color: Colors.textSecondary },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  newBadge: { backgroundColor: Colors.error, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  newBadgeText: { color: Colors.white, fontSize: 11, fontWeight: '700' },
  logoutBtn: { padding: 6 },
  mainTabs: { flexDirection: 'row', backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  mainTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  mainTabActive: { borderBottomColor: Colors.primary },
  mainTabText: { fontSize: Typography.fontSize.sm, fontWeight: '600', color: Colors.gray400 },
  stats: { flexDirection: 'row', padding: Spacing.sm, backgroundColor: Colors.white },
  statCard: { flex: 1, backgroundColor: Colors.gray50, borderRadius: BorderRadius.lg, padding: Spacing.sm, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  statCount: { fontSize: Typography.fontSize.xl, fontWeight: '800' },
  statLabel: { fontSize: 10, color: Colors.textSecondary, marginTop: 2 },
  driverTabs: { flexDirection: 'row', backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  driverTab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  driverTabCount: { fontSize: Typography.fontSize.lg, fontWeight: '800' },
  driverTabLabel: { fontSize: 10, marginTop: 1 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.white, margin: Spacing.md, borderRadius: BorderRadius.lg, paddingHorizontal: Spacing.md, paddingVertical: 10, borderWidth: 1, borderColor: Colors.border },
  searchInput: { flex: 1, fontSize: Typography.fontSize.sm, color: Colors.textPrimary },
  card: { backgroundColor: Colors.white, borderRadius: BorderRadius.xl, padding: Spacing.md, marginBottom: Spacing.sm, shadowColor: '#2B2FDE', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start' },
  avatar: { width: 50, height: 50, borderRadius: 25 },
  avatarFb: { width: 50, height: 50, borderRadius: 25, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarFbText: { color: Colors.white, fontWeight: '700', fontSize: 18 },
  cardBody: { flex: 1, marginLeft: Spacing.md },
  cardName: { fontSize: Typography.fontSize.base, fontWeight: '700', color: Colors.textPrimary },
  cardMeta: { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', borderRadius: BorderRadius.full, paddingHorizontal: 7, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  cardRight: { alignItems: 'flex-end' },
  cardDate: { fontSize: 10, color: Colors.gray400 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  modal: { flex: 1, backgroundColor: Colors.white },
  modalContent: { padding: Spacing.xl, paddingBottom: 60 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  modalTitle: { fontSize: Typography.fontSize.xl, fontWeight: '800', color: Colors.textPrimary },
  statusBanner: { flexDirection: 'row', alignItems: 'center', borderRadius: BorderRadius.lg, borderWidth: 1.5, padding: Spacing.md, marginBottom: Spacing.lg },
  statusBannerText: { fontSize: Typography.fontSize.base, fontWeight: '700' },
  section: { backgroundColor: Colors.gray50, borderRadius: BorderRadius.lg, padding: Spacing.base, marginBottom: Spacing.md },
  sectionTitle: { fontSize: Typography.fontSize.base, fontWeight: '700', color: Colors.textPrimary, marginBottom: Spacing.sm },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: Colors.border },
  detailLabel: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, flex: 1 },
  detailVal: { fontSize: Typography.fontSize.sm, color: Colors.textPrimary, fontWeight: '500', flex: 2, textAlign: 'right' },
  docLabel: { fontSize: Typography.fontSize.sm, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6 },
  docImg: { width: '100%', height: 200, borderRadius: BorderRadius.lg, marginBottom: 4 },
  docHint: { fontSize: 11, color: Colors.primary, textAlign: 'center', marginBottom: Spacing.md },
  adminMsgBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#EEF0FF', borderRadius: BorderRadius.md, padding: Spacing.md, marginTop: Spacing.md },
  adminMsgText: { flex: 1, fontSize: 13, color: Colors.primary, fontStyle: 'italic' },
  rejBox: { backgroundColor: Colors.errorLight, borderRadius: BorderRadius.md, padding: Spacing.md, marginTop: Spacing.md },
  rejLabel: { fontSize: 12, fontWeight: '700', color: Colors.error, marginBottom: 4 },
  rejText: { fontSize: Typography.fontSize.sm, color: Colors.textPrimary },
  actions: { marginTop: Spacing.xl },
  approveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.success, borderRadius: BorderRadius.lg, paddingVertical: 14 },
  messageBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0FF', borderRadius: BorderRadius.lg, paddingVertical: 14, borderWidth: 1.5, borderColor: Colors.primary },
  rejectBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.error, borderRadius: BorderRadius.lg, paddingVertical: 14 },
  actionText: { color: Colors.white, fontWeight: '700', fontSize: Typography.fontSize.base },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: Spacing.xl },
  smallModal: { backgroundColor: Colors.white, borderRadius: 20, padding: Spacing.xl, width: '100%' },
  smallModalTitle: { fontSize: Typography.fontSize.lg, fontWeight: '800', color: Colors.textPrimary, marginBottom: 4 },
  smallModalSub: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.base },
  textarea: { backgroundColor: Colors.gray50, borderRadius: BorderRadius.md, borderWidth: 1.5, borderColor: Colors.border, padding: Spacing.md, fontSize: Typography.fontSize.sm, color: Colors.textPrimary, height: 110, marginBottom: Spacing.base },
  modalBtns: { flexDirection: 'row' },
  cancelBtn: { flex: 1, borderWidth: 1.5, borderColor: Colors.border, borderRadius: BorderRadius.md, paddingVertical: 12, alignItems: 'center' },
  confirmRejectBtn: { flex: 1, backgroundColor: Colors.error, borderRadius: BorderRadius.md, paddingVertical: 12, alignItems: 'center' },
  zoomOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center' },
  zoomedImg: { width: '95%', height: '75%' } });
