import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  ArrowLeft,
  Bell,
  CalendarClock,
  History,
  House,
  KeyRound,
  LayoutGrid,
  LogOut,
  Menu,
  Receipt,
  Search,
  Star,
  UserRound,
  Utensils,
  X,
  XCircle,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { colors, radius, typography } from '../theme';

let savedCustomerSidebarScrollY = 0;

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const styleId = 'mobile-customer-no-scrollbar';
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

export const CUSTOMER_NAV_GROUPS = [
  {
    label: 'Discover & Stays',
    items: [
      { key: 'home', label: 'Home', icon: House, screen: 'CustomerHome' },
      { key: 'explore', label: 'Explore Hotels', icon: Search, screen: 'Explore' },
      { key: 'room-service', label: 'Room Service', icon: Utensils, screen: 'RoomService' },
    ],
  },
  {
    label: 'Guest Circle',
    items: [
      { key: 'overview', label: 'Overview', icon: LayoutGrid, screen: 'Account', section: 'overview' },
      { key: 'notifications', label: 'Notifications', icon: Bell, screen: 'Account', section: 'notifications' },
      { key: 'tables', label: 'Dining Tables', icon: Utensils, screen: 'Account', section: 'tables' },
      { key: 'profile', label: 'My Profile', icon: UserRound, screen: 'Account', section: 'profile' },
      { key: 'upcoming', label: 'Upcoming Bookings', icon: CalendarClock, screen: 'Account', section: 'upcoming' },
      { key: 'past', label: 'Past Bookings', icon: History, screen: 'Account', section: 'past' },
      { key: 'cancelled', label: 'Cancelled Bookings', icon: XCircle, screen: 'Account', section: 'cancelled' },
      { key: 'payments', label: 'Payment History', icon: Receipt, screen: 'Account', section: 'payments' },
      { key: 'reviews', label: 'My Reviews', icon: Star, screen: 'Account', section: 'reviews' },
      { key: 'password', label: 'Change Password', icon: KeyRound, screen: 'Account', section: 'password' },
    ],
  },
];

function SidebarContent({
  user,
  activeKey,
  unreadCount,
  onNavigateItem,
  onLogout,
  onClose,
}) {
  const navScrollRef = useRef(null);

  const restoreScrollPosition = () => {
    if (!navScrollRef.current || savedCustomerSidebarScrollY <= 0) return;
    navScrollRef.current.scrollTo({ y: savedCustomerSidebarScrollY, animated: false });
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
            <Text style={styles.brandName} numberOfLines={1}>Aurelia Palaces</Text>
            <Text style={styles.brandSub} numberOfLines={1}>GUEST CIRCLE</Text>
          </View>
          {onClose && (
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X color={colors.ink} size={18} />
            </Pressable>
          )}
        </View>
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
          savedCustomerSidebarScrollY = event.nativeEvent.contentOffset.y;
        }}
      >
        {CUSTOMER_NAV_GROUPS.map((group) => (
          <View key={group.label} style={styles.navGroup}>
            <Text style={styles.navGroupLabel}>{group.label.toUpperCase()}</Text>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === activeKey;
              const showBadge = item.key === 'notifications' && unreadCount > 0;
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
                  {showBadge && (
                    <View style={styles.badgePill}>
                      <Text style={styles.badgeText}>{unreadCount}</Text>
                    </View>
                  )}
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
              {(user?.name || 'G').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={styles.userMeta}>
            <Text style={styles.userName} numberOfLines={1}>{user?.name || 'Guest'}</Text>
            <Text style={styles.userEmail} numberOfLines={1}>{user?.email || ''}</Text>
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

export default function CustomerShell({
  navigation,
  activeKey,
  title,
  subtitle,
  showBack = false,
  scrollRef,
  children,
}) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const { session, unreadNotifications, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navigateItem = (item) => {
    setDrawerOpen(false);
    if (item.screen === 'Account') {
      navigation.navigate('Account', { section: item.section });
    } else {
      navigation.navigate(item.screen);
    }
  };

  const handleLogout = () => {
    savedCustomerSidebarScrollY = 0;
    setDrawerOpen(false);
    logout();
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.shell}>
        {isDesktop && (
          <View style={styles.desktopSidebarSlot}>
            <SidebarContent
              user={session?.user}
              activeKey={activeKey}
              unreadCount={unreadNotifications || 0}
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
                <Text style={styles.menuBtnText}>Menu</Text>
              </Pressable>
            )}
            {showBack && navigation?.canGoBack?.() && (
              <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={8}>
                <ArrowLeft color={colors.wine} size={16} />
              </Pressable>
            )}
            <View style={styles.topbarTitles}>
              <Text style={styles.topbarTitle} numberOfLines={1}>{title || 'Aurelia Palaces'}</Text>
              {!!subtitle && <Text style={styles.topbarSub} numberOfLines={1}>{subtitle}</Text>}
            </View>
            <Pressable
              onPress={() => navigation.navigate('Account', { section: 'notifications' })}
              style={styles.notifBtn}
              hitSlop={8}
            >
              <Bell color={colors.wine} size={16} />
              {unreadNotifications > 0 && (
                <View style={styles.notifDotBadge}>
                  <Text style={styles.notifDotText}>{unreadNotifications}</Text>
                </View>
              )}
            </Pressable>
          </View>

          <ScrollView ref={scrollRef} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
            <View style={styles.bodyInner}>{children}</View>
          </ScrollView>
        </View>
      </View>

      {!isDesktop && (
        <Modal visible={drawerOpen} animationType="fade" transparent onRequestClose={() => setDrawerOpen(false)}>
          <View style={styles.drawerOverlay}>
            <View style={styles.drawerPanel}>
              <SidebarContent
                user={session?.user}
                activeKey={activeKey}
                unreadCount={unreadNotifications || 0}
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
  shell: { flex: 1, flexDirection: 'row' },
  desktopSidebarSlot: { width: 256, borderRightWidth: 1, borderRightColor: colors.line, backgroundColor: colors.white },
  sidebar: { flex: 1, backgroundColor: colors.white },
  sidebarHeader: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandBadge: { width: 34, height: 34, borderRadius: 8, backgroundColor: colors.wine, alignItems: 'center', justifyContent: 'center' },
  brandBadgeText: { color: colors.brass, fontFamily: typography.display, fontSize: 20, fontWeight: '700' },
  brandTextWrap: { flex: 1 },
  brandName: { color: colors.ink, fontFamily: typography.display, fontSize: 18, fontWeight: '600' },
  brandSub: { color: colors.brass, fontFamily: typography.sansStrong, fontSize: 10, fontWeight: '700', letterSpacing: 1.4 },
  closeBtn: { padding: 4 },
  navScroll: { flex: 1 },
  webNoScrollbar: { scrollbarWidth: 'none', msOverflowStyle: 'none' },
  navScrollContent: { padding: 12, gap: 12 },
  navGroup: { gap: 3 },
  navGroupLabel: { color: '#8A6A33', fontSize: 10, fontWeight: '700', letterSpacing: 1.3, paddingHorizontal: 8, marginBottom: 3 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 10, borderRadius: radius.sm },
  navItemActive: { backgroundColor: colors.wine },
  navItemText: { color: colors.ink, fontFamily: typography.sans, fontSize: 13, fontWeight: '500', flex: 1 },
  navItemTextActive: { color: colors.white, fontWeight: '700' },
  badgePill: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: '#D97706', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '700' },
  sidebarFooter: { borderTopWidth: 1, borderTopColor: colors.line, padding: 12, gap: 8 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  userAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.sand, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  userAvatarText: { color: colors.wine, fontWeight: '700', fontSize: 13 },
  userMeta: { flex: 1 },
  userName: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  userEmail: { color: colors.muted, fontSize: 11 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: radius.sm, borderWidth: 1, borderColor: '#F3D4D1', backgroundColor: '#FFF9F8' },
  logoutText: { color: colors.red, fontSize: 12, fontWeight: '700' },
  mainColumn: { flex: 1, minWidth: 0 },
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: 10,
  },
  menuBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  menuBtnText: { color: colors.wine, fontFamily: typography.sansStrong, fontSize: 12, fontWeight: '700' },
  backBtn: { width: 34, height: 34, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  topbarTitles: { flex: 1 },
  topbarTitle: { color: colors.ink, fontFamily: typography.display, fontSize: 20, fontWeight: '600' },
  topbarSub: { color: colors.muted, fontFamily: typography.sans, fontSize: 11 },
  notifBtn: { position: 'relative', width: 34, height: 34, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  notifDotBadge: { position: 'absolute', top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: '#D97706', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  notifDotText: { color: colors.white, fontSize: 9, fontWeight: '700' },
  bodyContent: { padding: 16, paddingBottom: 32, alignItems: 'center' },
  bodyInner: { width: '100%', maxWidth: 680 },
  drawerOverlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(22, 18, 15, 0.48)' },
  drawerPanel: { width: 276, maxWidth: '82%', height: '100%', backgroundColor: colors.white },
  drawerScrim: { flex: 1 },
});
