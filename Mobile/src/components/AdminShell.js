import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BarChart3,
  BedDouble,
  Bell,
  Briefcase,
  Building,
  CalendarDays,
  ClipboardList,
  CreditCard,
  DoorOpen,
  Globe,
  Image as ImageIcon,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Receipt,
  RefreshCw,
  Settings,
  Sparkles,
  Tag,
  UserCheck,
  UserCog,
  Users,
  UtensilsCrossed,
  Wrench,
  X,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { colors, radius, typography } from '../theme';

let savedSidebarScrollY = 0;

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const styleId = 'mobile-admin-no-scrollbar';
  if (!document.getElementById(styleId)) {
    const styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = `
      [data-no-scrollbar="true"] { scrollbar-width: none !important; -ms-overflow-style: none !important; }
      [data-no-scrollbar="true"]::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }
    `;
    document.head.appendChild(styleEl);
  }
}

export const ADMIN_NAV_GROUPS = [
  {
    label: 'Operations',
    items: [
      { key: 'dashboard', moduleKey: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, screen: 'AdminHome', permission: null },
      { key: 'frontdesk', moduleKey: 'front-desk', label: 'Front Desk', icon: UserCheck, screen: 'AdminModule', moduleId: 'frontdesk', permission: 'booking.view' },
      { key: 'bookings', moduleKey: 'reservations', label: 'Reservations', icon: ClipboardList, screen: 'AdminModule', moduleId: 'bookings', permission: 'booking.view' },
      { key: 'inventory', moduleKey: 'inventory', label: 'Room Inventory', icon: CalendarDays, screen: 'AdminModule', moduleId: 'inventory', permission: 'room.view' },
      { key: 'housekeeping', moduleKey: 'housekeeping', label: 'Housekeeping', icon: Sparkles, screen: 'AdminModule', moduleId: 'housekeeping', permission: 'housekeeping.view' },
      { key: 'maintenance', moduleKey: 'maintenance', label: 'Maintenance', icon: Wrench, screen: 'AdminModule', moduleId: 'maintenance', permission: 'maintenance.view' },
    ],
  },
  {
    label: 'Property & Rates',
    items: [
      { key: 'hotel-profile', moduleKey: 'hotel-profile', label: 'Hotel Profile', icon: Building, screen: 'AdminModule', moduleId: 'hotel-profile', permission: 'hotel.view' },
      { key: 'room-categories', moduleKey: 'room-categories', label: 'Room Categories', icon: BedDouble, screen: 'AdminModule', moduleId: 'room-categories', permission: 'room.view' },
      { key: 'rooms', moduleKey: 'rooms', label: 'Rooms', icon: DoorOpen, screen: 'AdminModule', moduleId: 'rooms', permission: 'room.view' },
      { key: 'pricing', moduleKey: 'pricing', label: 'Rate & Pricing', icon: IndianRupee, screen: 'AdminModule', moduleId: 'pricing', permission: 'rate.view' },
      { key: 'coupons', moduleKey: 'coupons', label: 'Coupons & Offers', icon: Tag, screen: 'AdminModule', moduleId: 'coupons', permission: 'coupon.view' },
    ],
  },
  {
    label: 'Guests & Revenue',
    items: [
      { key: 'guests', moduleKey: 'guests', label: 'Guests / CRM', icon: Users, screen: 'AdminModule', moduleId: 'guests', permission: 'guest.view' },
      { key: 'payments', moduleKey: 'payments', label: 'Payments & Billing', icon: CreditCard, screen: 'AdminModule', moduleId: 'payments', permission: 'payment.view' },
      { key: 'folios', moduleKey: 'folios', label: 'Guest Folios', icon: Receipt, screen: 'AdminModule', moduleId: 'folios', permission: 'folio.view' },
      { key: 'restaurant', moduleKey: 'restaurant', label: 'Restaurant & Dining', icon: UtensilsCrossed, screen: 'AdminModule', moduleId: 'restaurant', permission: 'service.view' },
      { key: 'services', moduleKey: 'services', label: 'Guest Services', icon: Briefcase, screen: 'AdminModule', moduleId: 'services', permission: 'service.view' },
    ],
  },
  {
    label: 'Website Management',
    items: [
      { key: 'cms-overview', moduleKey: 'website-cms', label: 'Website Overview', icon: LayoutDashboard, screen: 'AdminWebsiteCms', section: 'overview', permission: 'website.view' },
      { key: 'cms-dining', moduleKey: 'website-cms', label: 'Dining', icon: UtensilsCrossed, screen: 'AdminWebsiteCms', section: 'dining', permission: 'website.view' },
      { key: 'cms-offers', moduleKey: 'website-cms', label: 'Current Offers', icon: Tag, screen: 'AdminWebsiteCms', section: 'offers', permission: 'website.view' },
      { key: 'cms-patrons', moduleKey: 'website-cms', label: 'Notes from Our Patrons', icon: MessageSquare, screen: 'AdminWebsiteCms', section: 'patrons', permission: 'website.view' },
      { key: 'cms-gallery', moduleKey: 'website-cms', label: 'Hotel Gallery', icon: ImageIcon, screen: 'AdminWebsiteCms', section: 'gallery', permission: 'website.view' },
      { key: 'cms-banners', moduleKey: 'website-cms', label: 'Website Banners', icon: Globe, screen: 'AdminWebsiteCms', section: 'banners', permission: 'website.view' },
      { key: 'cms-pages', moduleKey: 'website-cms', label: 'Content Pages', icon: Building, screen: 'AdminWebsiteCms', section: 'pages', permission: 'website.view' },
    ],
  },
  {
    label: 'Platform & Team',
    items: [
      { key: 'reports', moduleKey: 'reports', label: 'Reports & Analytics', icon: BarChart3, screen: 'AdminModule', moduleId: 'reports', permission: 'reports.view' },
      { key: 'staff', moduleKey: 'staff', label: 'Staff Management', icon: UserCog, screen: 'AdminModule', moduleId: 'staff', permission: 'staff.view' },
      { key: 'notifications', moduleKey: 'notifications', label: 'Notifications', icon: Bell, screen: 'AdminModule', moduleId: 'notifications', permission: 'notification.view' },
      { key: 'settings', moduleKey: 'settings', label: 'Profile & Settings', icon: Settings, screen: 'AdminProfile', permission: null },
    ],
  },
];

export function canAccessAdminItem(item, membership, permissionsSet) {
  if (!item) return false;
  const roleCode = String(membership?.role?.code || '').toUpperCase();
  if (roleCode === 'TENANT_OWNER' || roleCode === 'SUPER_ADMIN') {
    return true;
  }
  if (Array.isArray(membership?.allowedModules) && item.moduleKey) {
    return membership.allowedModules.includes(item.moduleKey);
  }
  return !item.permission || permissionsSet.has(item.permission);
}

function SidebarContent({
  session,
  branches,
  visibleGroups,
  activeKey,
  onSelectBranch,
  onNavigateItem,
  onLogout,
  onClose,
}) {
  const navScrollRef = useRef(null);

  const restoreScrollPosition = () => {
    if (!navScrollRef.current || savedSidebarScrollY <= 0) return;
    navScrollRef.current.scrollTo({ y: savedSidebarScrollY, animated: false });
  };

  useLayoutEffect(() => {
    restoreScrollPosition();
  }, [activeKey]);

  useEffect(() => {
    const timer = setTimeout(restoreScrollPosition, 0);
    return () => clearTimeout(timer);
  }, [activeKey]);

  return (
    <View style={styles.sidebar}>
      <View style={styles.sidebarHeader}>
        <View style={styles.brandRow}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandBadgeText}>A</Text>
          </View>
          <View style={styles.brandTextWrap}>
            <Text style={styles.brandName} numberOfLines={1}>
              {session?.activeMembership?.tenant?.name || 'Property Console'}
            </Text>
            <Text style={styles.brandSub} numberOfLines={1}>
              {session?.activeMembership?.role?.name || 'Hotel Staff'}
            </Text>
          </View>
          {onClose && (
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X color={colors.ink} size={18} />
            </Pressable>
          )}
        </View>

        {branches.length > 1 && (
          <View style={styles.branchRow}>
            {branches.map((branch) => {
              const selected = branch._id === session?.activeBranch?._id;
              return (
                <Pressable
                  key={branch._id}
                  onPress={() => onSelectBranch(branch)}
                  style={[styles.branchPill, selected && styles.branchPillActive]}
                >
                  <Text style={[styles.branchPillText, selected && styles.branchPillTextActive]} numberOfLines={1}>
                    {branch.code || branch.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <ScrollView
        ref={navScrollRef}
        style={[styles.navScroll, Platform.OS === 'web' && styles.webNoScrollbar]}
        contentContainerStyle={styles.navScrollContent}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        dataSet={{ noScrollbar: 'true' }}
        onLayout={restoreScrollPosition}
        onContentSizeChange={restoreScrollPosition}
        onScroll={(event) => {
          savedSidebarScrollY = event.nativeEvent.contentOffset.y;
        }}
      >
        {visibleGroups.map((group) => (
          <View key={group.label} style={styles.navGroup}>
            <Text style={styles.navGroupLabel}>{group.label.toUpperCase()}</Text>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === activeKey;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => onNavigateItem(item)}
                  style={[styles.navItem, isActive && styles.navItemActive]}
                >
                  <Icon color={isActive ? colors.brass : colors.muted} size={16} />
                  <Text style={[styles.navItemText, isActive && styles.navItemTextActive]} numberOfLines={1}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      <View style={styles.sidebarFooter}>
        <View style={styles.userRow}>
          <View style={styles.userAvatar}>
            <Text style={styles.userAvatarText}>
              {(session?.user?.name || 'H').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={styles.userMeta}>
            <Text style={styles.userName} numberOfLines={1}>{session?.user?.name || 'Hotel Admin'}</Text>
            <Text style={styles.userEmail} numberOfLines={1}>{session?.user?.email}</Text>
          </View>
        </View>
        <Pressable onPress={onLogout} style={styles.logoutBtn}>
          <LogOut color={colors.red} size={15} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function AdminShell({ navigation, activeKey, title, subtitle, onSync, syncing = false, children }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const { session, selectScope, logout, unreadNotifications } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const permissions = useMemo(
    () => new Set((session?.activeMembership?.permissions || []).map((item) => item.toLowerCase())),
    [session?.activeMembership?.permissions]
  );

  const visibleGroups = useMemo(
    () => ADMIN_NAV_GROUPS
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => canAccessAdminItem(item, session?.activeMembership, permissions)),
      }))
      .filter((group) => group.items.length > 0),
    [permissions, session?.activeMembership]
  );

  const visibleItems = useMemo(
    () => visibleGroups.flatMap((group) => group.items),
    [visibleGroups]
  );

  const navigateItem = (item) => {
    setDrawerOpen(false);
    if (item.screen === 'AdminModule') {
      navigation.navigate('AdminModule', { moduleId: item.moduleId });
    } else if (item.screen === 'AdminWebsiteCms') {
      navigation.navigate('AdminWebsiteCms', { section: item.section });
    } else {
      navigation.navigate(item.screen);
    }
  };

  const handleLogout = () => {
    savedSidebarScrollY = 0;
    logout();
  };

  const branches = session?.availableBranches || [];
  const activeBranchName = session?.activeBranch?.hotelName || session?.activeBranch?.name || session?.activeMembership?.tenant?.name || 'Hotel Property';
  const roleLabel = session?.activeMembership?.role?.name || 'Hotel Staff';
  const userHeaderLine = `${session?.user?.name || 'Team Member'} (${roleLabel})`;
  const canOpenNotifications = canAccessAdminItem(
    { key: 'notifications', moduleKey: 'notifications', permission: 'notification.view' },
    session?.activeMembership,
    permissions
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.shell}>
        {isDesktop && (
          <View style={styles.desktopSidebarSlot}>
            <SidebarContent
              session={session}
              branches={branches}
              visibleGroups={visibleGroups}
              activeKey={activeKey}
              onSelectBranch={(branch) => selectScope(session.activeMembership, branch)}
              onNavigateItem={navigateItem}
              onLogout={handleLogout}
            />
          </View>
        )}

        <View style={styles.mainColumn}>
          <View style={styles.topbar}>
            {!isDesktop && (
              <Pressable onPress={() => setDrawerOpen(true)} style={styles.menuBtn} hitSlop={8}>
                <Menu color={colors.wine} size={17} />
                <Text style={styles.menuBtnText}>Modules</Text>
              </Pressable>
            )}
            <View style={styles.topbarTitles}>
              <Text style={styles.topbarSub} numberOfLines={1}>
                {subtitle || `${activeBranchName} · Property Operations Console`}
              </Text>
              <Text style={styles.topbarTitle} numberOfLines={1}>
                {activeKey === 'dashboard' ? userHeaderLine : (title || userHeaderLine)}
              </Text>
            </View>
            <View style={styles.topbarActions}>
              {canOpenNotifications && (
                <Pressable
                  onPress={() => navigation.navigate('AdminModule', { moduleId: 'notifications' })}
                  style={styles.bellBtn}
                  hitSlop={6}
                >
                  <Bell color={colors.ink} size={17} />
                  {unreadNotifications > 0 && (
                    <View style={styles.bellBadge}>
                      <Text style={styles.bellBadgeText}>
                        {unreadNotifications > 99 ? '99+' : unreadNotifications}
                      </Text>
                    </View>
                  )}
                </Pressable>
              )}
              {typeof onSync === 'function' ? (
                <Pressable onPress={onSync} disabled={syncing} style={styles.syncBtn}>
                  <RefreshCw color={colors.ink} size={14} />
                  <Text style={styles.syncBtnText}>{syncing ? 'Syncing…' : 'Sync DB'}</Text>
                </Pressable>
              ) : (
                <View style={styles.topbarBadge}>
                  <Text style={styles.topbarBadgeText} numberOfLines={1}>
                    {roleLabel}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {!isDesktop && visibleItems.length > 0 && (
            <View style={styles.mobileModuleBar}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.mobileModuleBarContent}
                dataSet={{ noScrollbar: 'true' }}
              >
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = item.key === activeKey;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => navigateItem(item)}
                      style={[styles.mobileModuleChip, active && styles.mobileModuleChipActive]}
                    >
                      <Icon size={13} color={active ? colors.white : colors.wine} />
                      <Text style={[styles.mobileModuleChipText, active && styles.mobileModuleChipTextActive]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <ScrollView
            style={styles.contentScroll}
            contentContainerStyle={styles.contentContainer}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </View>

      {!isDesktop && (
        <Modal visible={drawerOpen} transparent animationType="fade" onRequestClose={() => setDrawerOpen(false)}>
          <View style={styles.drawerBackdrop}>
            <View style={styles.drawerPanel}>
              <SidebarContent
                session={session}
                branches={branches}
                visibleGroups={visibleGroups}
                activeKey={activeKey}
                onSelectBranch={(branch) => selectScope(session.activeMembership, branch)}
                onNavigateItem={navigateItem}
                onLogout={handleLogout}
                onClose={() => setDrawerOpen(false)}
              />
            </View>
            <Pressable style={styles.drawerScrim} onPress={() => setDrawerOpen(false)} />
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  shell: { flex: 1, flexDirection: 'row', backgroundColor: colors.paper },
  desktopSidebarSlot: { width: 268, borderRightWidth: 1, borderRightColor: colors.line, backgroundColor: colors.white },
  sidebar: { flex: 1, backgroundColor: colors.white },
  sidebarHeader: { paddingHorizontal: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandBadge: { width: 34, height: 34, borderRadius: 8, backgroundColor: colors.wine, alignItems: 'center', justifyContent: 'center' },
  brandBadgeText: { color: colors.brass, fontFamily: typography.display, fontSize: 19, fontWeight: '700' },
  brandTextWrap: { flex: 1, minWidth: 0 },
  brandName: { color: colors.ink, fontFamily: typography.sansBold, fontSize: 13, fontWeight: '700' },
  brandSub: { color: colors.muted, fontFamily: typography.sans, fontSize: 11, marginTop: 1 },
  closeBtn: { padding: 4 },
  branchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  branchPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.field },
  branchPillActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  branchPillText: { fontSize: 10, fontWeight: '600', color: colors.ink },
  branchPillTextActive: { color: colors.white },
  navScroll: { flex: 1 },
  webNoScrollbar: { scrollbarWidth: 'none', msOverflowStyle: 'none' },
  navScrollContent: { paddingHorizontal: 10, paddingVertical: 12, gap: 14 },
  navGroup: { gap: 2 },
  navGroupLabel: { paddingHorizontal: 10, marginBottom: 4, fontSize: 10, fontWeight: '700', letterSpacing: 1, color: '#9A9184' },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 9, borderRadius: radius.md },
  navItemActive: { backgroundColor: colors.wine },
  navItemText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#44403C' },
  navItemTextActive: { color: colors.white },
  sidebarFooter: { borderTopWidth: 1, borderTopColor: colors.line, padding: 12, gap: 10, backgroundColor: colors.paper },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  userAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  userAvatarText: { color: colors.wine, fontWeight: '700', fontSize: 13 },
  userMeta: { flex: 1, minWidth: 0 },
  userName: { fontSize: 12, fontWeight: '700', color: colors.ink },
  userEmail: { fontSize: 11, color: colors.muted },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: radius.sm, borderWidth: 1, borderColor: '#E8CBC6', backgroundColor: '#FDF6F5' },
  logoutText: { color: colors.red, fontSize: 12, fontWeight: '700' },
  mainColumn: { flex: 1, minWidth: 0, backgroundColor: colors.paper },
  topbar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
  menuBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.field },
  menuBtnText: { fontSize: 12, fontWeight: '700', color: colors.wine },
  mobileModuleBar: { backgroundColor: '#FAF7F2', borderBottomWidth: 1, borderBottomColor: colors.line },
  mobileModuleBarContent: { paddingHorizontal: 12, paddingVertical: 8, gap: 7, alignItems: 'center' },
  mobileModuleChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  mobileModuleChipActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  mobileModuleChipText: { fontSize: 11, fontWeight: '600', color: colors.ink },
  mobileModuleChipTextActive: { color: colors.white },
  topbarTitles: { flex: 1, minWidth: 0 },
  topbarTitle: { fontSize: 14, fontWeight: '700', color: '#1C1917', fontFamily: typography.sansBold, marginTop: 1 },
  topbarSub: { fontSize: 11, color: '#6B655C' },
  topbarActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bellBtn: { width: 34, height: 34, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  bellBadge: { position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.wine, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  bellBadgeText: { color: colors.white, fontSize: 9, fontWeight: '700' },
  syncBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 7, borderRadius: radius.md, borderWidth: 1, borderColor: '#E6E0D4', backgroundColor: '#FAF8F4' },
  syncBtnText: { fontSize: 12, fontWeight: '600', color: '#1C1917' },
  topbarBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.sand, borderWidth: 1, borderColor: colors.line, maxWidth: 140 },
  topbarBadgeText: { fontSize: 11, fontWeight: '700', color: colors.wine },
  contentScroll: { flex: 1 },
  contentContainer: { padding: 16, paddingBottom: 32, width: '100%', maxWidth: 1240, alignSelf: 'center' },
  drawerBackdrop: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(22, 18, 15, 0.45)' },
  drawerPanel: { width: 280, maxWidth: '82%', height: '100%', backgroundColor: colors.white },
  drawerScrim: { flex: 1 },
});
