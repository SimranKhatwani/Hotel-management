import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { API_BASE_URL } from '../config/apiConfig';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/apiClient';
import { staffApi } from '../services/hotelApi';
import AdminShell from '../components/AdminShell';
import { Button, Card, Field, Notice } from '../components/ui';
import { colors, radius, typography } from '../theme';

const SECTION_CONFIG = {
  overview: { label: 'Website Overview', types: null },
  dining: { label: 'Dining', types: ['DINING'] },
  wellness: { label: 'Wellness & Experiences', types: ['SPA', 'EXPERIENCE'] },
  offers: { label: 'Current Offers', types: ['OFFER'] },
  patrons: { label: 'Notes from Our Patrons', types: ['PATRON_NOTE'] },
  gallery: { label: 'Hotel Gallery', types: ['GALLERY'] },
  banners: { label: 'Website Banners', types: ['BANNER'] },
  pages: { label: 'Content Pages', types: ['PAGE'] },
};

const CONTENT_TYPES = [
  ['DINING', 'Dining'],
  ['SPA', 'Spa & Wellness'],
  ['EXPERIENCE', 'Experiences & Activities'],
  ['OFFER', 'Current Offers'],
  ['PATRON_NOTE', 'Notes from Our Patrons'],
  ['GALLERY', 'Hotel Gallery'],
  ['BANNER', 'Website Banner'],
  ['PAGE', 'Content Page'],
];

const TYPE_LABELS = Object.fromEntries(CONTENT_TYPES);

function resolveImageUri(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:') || url.startsWith('data:')) return url;
  if (url.startsWith('/public/')) return `${API_BASE_URL}${url}`;
  return url;
}

function CmsAssetImage({ src, isPublished = true, style, fallbackLabel }) {
  const [resolved, setResolved] = useState('');
  const [triedAuth, setTriedAuth] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrlToRevoke = '';
    setTriedAuth(false);

    if (!src) {
      setResolved('');
      return undefined;
    }

    if (isPublished || !src.startsWith('/public/website-assets/')) {
      setResolved(resolveImageUri(src));
      return undefined;
    }

    staffApi.getWebsiteAssetPreview(src)
      .then((res) => {
        if (!active) {
          if (res?.revoke && res.uri) URL.revokeObjectURL(res.uri);
          return;
        }
        if (res?.revoke) objectUrlToRevoke = res.uri;
        setResolved(res?.uri || '');
      })
      .catch(() => {
        if (active) setResolved('');
      });

    return () => {
      active = false;
      if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke);
    };
  }, [src, isPublished]);

  const handleImageError = () => {
    if (triedAuth || !src?.startsWith('/public/website-assets/')) {
      setResolved('');
      return;
    }
    setTriedAuth(true);
    staffApi.getWebsiteAssetPreview(src)
      .then((res) => setResolved(res?.uri || ''))
      .catch(() => setResolved(''));
  };

  if (!resolved) {
    return (
      <View style={styles.thumbPlaceholder}>
        <Text style={styles.thumbPlaceholderText}>{fallbackLabel || 'W'}</Text>
      </View>
    );
  }

  return <Image source={{ uri: resolved }} style={style} resizeMode="cover" onError={handleImageError} />;
}

function emptyForm(type = 'DINING') {
  return {
    type,
    title: '',
    subtitle: '',
    category: '',
    pageKey: '',
    shortDescription: '',
    description: '',
    coverImage: '',
    ctaLabel: '',
    ctaDestination: '',
    displayOrder: '0',
    isPublished: true,
    patronName: '',
    rating: 5,
    cuisineType: '',
    openingHours: '',
    location: '',
    heading: '',
    subheading: '',
    terms: '',
  };
}

export default function AdminWebsiteCmsScreen({ navigation, route }) {
  const section = route.params?.section || 'overview';
  const config = SECTION_CONFIG[section] || SECTION_CONFIG.overview;
  const { session } = useAuth();
  const permissions = new Set((session?.activeMembership?.permissions || []).map((p) => p.toLowerCase()));
  const canView = permissions.has('website.view');
  const canManage = permissions.has('website.manage');

  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(emptyForm(config.types?.[0] || 'DINING'));
  const [uploading, setUploading] = useState(false);
  const [localPreviewUri, setLocalPreviewUri] = useState('');

  const loadContent = useCallback(async () => {
    if (!canView || !session?.activeBranch?._id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = {
        limit: 50,
        status: statusFilter,
        ...(config.types?.length ? { type: config.types.join(',') } : {}),
      };
      const res = await staffApi.websiteContent(params);
      setItems(res?.items || []);
    } catch (e) {
      setError(getErrorMessage(e));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [canView, config.types, session?.activeBranch?._id, statusFilter]);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  const openEditor = (item = null) => {
    setLocalPreviewUri('');
    setEditingItem(item);
    if (item) {
      setForm({
        ...emptyForm(item.type),
        ...item,
        displayOrder: String(item.displayOrder ?? 0),
        rating: Number(item.rating || 5),
        patronName: item.patronName || '',
      });
    } else {
      setForm(emptyForm(config.types?.[0] || 'DINING'));
    }
    setEditorOpen(true);
  };

  const handleWebFileUpload = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      Alert.alert('Image URL', 'Paste a public HTTPS or uploaded /public/website-assets/... image path in the Cover Image field.');
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.onchange = async (event) => {
      const file = event.target?.files?.[0];
      if (!file) return;
      if (typeof URL !== 'undefined') {
        setLocalPreviewUri(URL.createObjectURL(file));
      }
      setUploading(true);
      setError('');
      try {
        const fd = new FormData();
        fd.append('images', file);
        const res = await staffApi.uploadWebsiteImages(fd);
        const url = res?.assets?.[0]?.url;
        if (url) {
          setForm((prev) => ({
            ...prev,
            coverImage: url,
            ...(prev.type === 'BANNER' ? { desktopImage: url } : {}),
          }));
        }
      } catch (e) {
        setError(getErrorMessage(e));
      } finally {
        setUploading(false);
      }
    };
    input.click();
  };

  const saveContent = async () => {
    if (!form.title.trim()) {
      setError('Title is required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload = {
        type: form.type,
        title: form.title.trim(),
        subtitle: form.subtitle || '',
        category: form.category || '',
        pageKey: form.pageKey || '',
        shortDescription: form.shortDescription || '',
        description: form.description || '',
        coverImage: form.coverImage || '',
        ctaLabel: form.ctaLabel || '',
        ctaDestination: form.ctaDestination || '',
        displayOrder: Number(form.displayOrder || 0),
        isPublished: Boolean(form.isPublished),
        patronName: form.patronName || '',
        rating: Number(form.rating || 5),
        cuisineType: form.cuisineType || '',
        openingHours: form.openingHours || '',
        location: form.location || '',
        heading: form.heading || '',
        subheading: form.subheading || '',
        terms: form.terms || '',
        ...(form.type === 'BANNER' ? { desktopImage: form.desktopImage || form.coverImage || '' } : {}),
      };
      if (editingItem) {
        await staffApi.updateWebsiteContent(editingItem._id, payload);
      } else {
        await staffApi.createWebsiteContent(payload);
      }
      setEditorOpen(false);
      await loadContent();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const togglePublish = async (item) => {
    setBusy(true);
    setError('');
    try {
      await staffApi.updateWebsiteContent(item._id, { isPublished: !item.isPublished });
      await loadContent();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const archiveItem = async (item) => {
    setBusy(true);
    setError('');
    try {
      await staffApi.archiveWebsiteContent(item._id);
      await loadContent();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const allowedTypes = config.types?.length
    ? CONTENT_TYPES.filter(([type]) => config.types.includes(type))
    : CONTENT_TYPES;

  return (
    <AdminShell
      navigation={navigation}
      activeKey={`cms-${section}`}
      title={config.label}
      subtitle="Website Management · Manage published hotel storefront content"
    >
      {!canView ? (
        <Notice tone="error">Your assigned role does not include Website Management access.</Notice>
      ) : (
        <View style={styles.container}>
          <View style={styles.toolbar}>
            <View style={styles.filterPills}>
              {['ACTIVE', 'INACTIVE', 'ALL'].map((st) => (
                <Pressable
                  key={st}
                  onPress={() => setStatusFilter(st)}
                  style={[styles.filterPill, statusFilter === st && styles.filterPillActive]}
                >
                  <Text style={[styles.filterText, statusFilter === st && styles.filterTextActive]}>
                    {st === 'ACTIVE' ? 'Active' : st === 'INACTIVE' ? 'Archived' : 'All'}
                  </Text>
                </Pressable>
              ))}
            </View>
            {canManage && (
              <Button title="+ Add Content" compact onPress={() => openEditor(null)} />
            )}
          </View>

          {error ? <Notice tone="error">{error}</Notice> : null}
          {loading ? <Notice>Loading website content…</Notice> : null}
          {!loading && !items.length && !error && (
            <Notice>No items found in {config.label}. Tap "+ Add Content" to create one.</Notice>
          )}

          <View style={styles.list}>
            {items.map((item) => {
              const imageSrc = item.coverImage || item.desktopImage;
              return (
                <Card key={item._id} style={styles.itemCard}>
                  <View style={styles.itemRow}>
                    <CmsAssetImage
                      src={imageSrc}
                      isPublished={item.isPublished && item.status !== 'INACTIVE'}
                      style={styles.thumb}
                      fallbackLabel={TYPE_LABELS[item.type]?.slice(0, 1) || 'W'}
                    />
                    <View style={styles.itemBody}>
                      <View style={styles.badges}>
                        <Text style={styles.typeTag}>{TYPE_LABELS[item.type] || item.type}</Text>
                        <Text style={[styles.pubTag, item.isPublished ? styles.pubTagLive : styles.pubTagDraft]}>
                          {item.status === 'INACTIVE' ? 'Archived' : item.isPublished ? 'Published' : 'Draft'}
                        </Text>
                      </View>
                      <Text style={styles.itemTitle}>{item.title}</Text>
                      {item.type === 'PATRON_NOTE' && (
                        <Text style={styles.patronLine}>
                          {'★'.repeat(Math.min(5, Math.max(1, Number(item.rating || 5))))} · {item.patronName || item.subtitle || 'Verified Patron'}
                        </Text>
                      )}
                      {!!(item.shortDescription || item.subtitle || item.description) && (
                        <Text style={styles.itemDesc} numberOfLines={2}>
                          {item.shortDescription || item.subtitle || item.description}
                        </Text>
                      )}
                    </View>
                  </View>

                  {canManage && item.status !== 'INACTIVE' && (
                    <View style={styles.itemActions}>
                      <Pressable onPress={() => togglePublish(item)} style={styles.actionBtn}>
                        <Text style={styles.actionBtnText}>{item.isPublished ? 'Unpublish' : 'Publish'}</Text>
                      </Pressable>
                      <Pressable onPress={() => openEditor(item)} style={styles.actionBtn}>
                        <Text style={styles.actionBtnText}>Edit</Text>
                      </Pressable>
                      <Pressable onPress={() => archiveItem(item)} style={[styles.actionBtn, styles.archiveBtn]}>
                        <Text style={styles.archiveBtnText}>Archive</Text>
                      </Pressable>
                    </View>
                  )}
                </Card>
              );
            })}
          </View>
        </View>
      )}

      <Modal visible={editorOpen} animationType="slide" transparent onRequestClose={() => setEditorOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? 'Edit Website Content' : 'Add Website Content'}</Text>
              <Pressable onPress={() => setEditorOpen(false)}>
                <Text style={styles.modalClose}>Close</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              {!editingItem && allowedTypes.length > 1 && (
                <View style={styles.typeSelectRow}>
                  {allowedTypes.map(([type, label]) => (
                    <Pressable
                      key={type}
                      onPress={() => setForm((prev) => ({ ...prev, type }))}
                      style={[styles.filterPill, form.type === type && styles.filterPillActive]}
                    >
                      <Text style={[styles.filterText, form.type === type && styles.filterTextActive]}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <Field label={form.type === 'PATRON_NOTE' ? 'Note Headline' : 'Title'} value={form.title} onChangeText={(title) => setForm({ ...form, title })} />
              {form.type === 'PATRON_NOTE' && (
                <>
                  <Field label="Patron Name" value={form.patronName} onChangeText={(patronName) => setForm({ ...form, patronName })} />
                  <View style={styles.ratingRow}>
                    <Text style={styles.ratingLabel}>Rating:</Text>
                    {[5, 4, 3, 2, 1].map((stars) => (
                      <Pressable
                        key={stars}
                        onPress={() => setForm({ ...form, rating: stars })}
                        style={[styles.filterPill, Number(form.rating) === stars && styles.filterPillActive]}
                      >
                        <Text style={[styles.filterText, Number(form.rating) === stars && styles.filterTextActive]}>
                          {stars} ★
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
              {form.type === 'PAGE' && (
                <Field label="Page Key (home, about, dining, spa, offers, gallery, contact, faq)" value={form.pageKey} onChangeText={(pageKey) => setForm({ ...form, pageKey })} autoCapitalize="none" />
              )}
              <Field label="Subtitle / Stay Context" value={form.subtitle} onChangeText={(subtitle) => setForm({ ...form, subtitle })} />
              <Field label="Category" value={form.category} onChangeText={(category) => setForm({ ...form, category })} />
              <Field label={form.type === 'PATRON_NOTE' ? 'Patron Quote / Reflection' : 'Short Description'} value={form.shortDescription} onChangeText={(shortDescription) => setForm({ ...form, shortDescription })} multiline />
              {form.type !== 'PATRON_NOTE' && (
                <Field label="Detailed Description" value={form.description} onChangeText={(description) => setForm({ ...form, description })} multiline />
              )}
              {form.type === 'DINING' && (
                <>
                  <Field label="Cuisine Type" value={form.cuisineType} onChangeText={(cuisineType) => setForm({ ...form, cuisineType })} />
                  <Field label="Opening Hours" value={form.openingHours} onChangeText={(openingHours) => setForm({ ...form, openingHours })} />
                  <Field label="Location" value={form.location} onChangeText={(location) => setForm({ ...form, location })} />
                </>
              )}
              {form.type === 'BANNER' && (
                <>
                  <Field label="Banner Heading" value={form.heading} onChangeText={(heading) => setForm({ ...form, heading })} />
                  <Field label="Announcement Subheading" value={form.subheading} onChangeText={(subheading) => setForm({ ...form, subheading })} />
                </>
              )}

              <View style={styles.uploadBox}>
                {(localPreviewUri || form.coverImage) && (
                  <View style={styles.editorPreviewWrap}>
                    {localPreviewUri ? (
                      <Image source={{ uri: localPreviewUri }} style={styles.editorPreview} resizeMode="cover" />
                    ) : (
                      <CmsAssetImage
                        src={form.coverImage}
                        isPublished={Boolean(editingItem?.isPublished)}
                        style={styles.editorPreview}
                        fallbackLabel={TYPE_LABELS[form.type]?.slice(0, 1) || 'W'}
                      />
                    )}
                  </View>
                )}
                <Button
                  title={uploading ? 'Uploading image…' : 'Upload Image from Computer'}
                  secondary
                  compact
                  onPress={handleWebFileUpload}
                  busy={uploading}
                />
                <Field label="Cover Image URL" value={form.coverImage} onChangeText={(coverImage) => setForm({ ...form, coverImage })} autoCapitalize="none" />
              </View>

              <Pressable
                onPress={() => setForm((prev) => ({ ...prev, isPublished: !prev.isPublished }))}
                style={styles.publishToggle}
              >
                <Text style={styles.publishToggleText}>
                  {form.isPublished ? '☑ Publish immediately on website' : '☐ Save as draft'}
                </Text>
              </Pressable>

              <Button title={editingItem ? 'Save Changes' : 'Create Content'} onPress={saveContent} busy={busy || uploading} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  filterPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  filterPillActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  filterText: { fontSize: 11, fontWeight: '600', color: colors.ink },
  filterTextActive: { color: colors.white },
  list: { gap: 10 },
  itemCard: { marginBottom: 0 },
  itemRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 72, height: 72, borderRadius: radius.sm, backgroundColor: colors.sand, borderWidth: 1, borderColor: colors.line },
  thumbPlaceholder: { width: 72, height: 72, borderRadius: radius.sm, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  thumbPlaceholderText: { fontFamily: typography.display, fontSize: 24, color: colors.wine, fontWeight: '700' },
  itemBody: { flex: 1, minWidth: 0, gap: 3 },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typeTag: { fontSize: 10, fontWeight: '700', color: '#8A6A33', textTransform: 'uppercase' },
  pubTag: { fontSize: 10, fontWeight: '700', paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill },
  pubTagLive: { backgroundColor: '#E6F4EE', color: '#1F6D4E' },
  pubTagDraft: { backgroundColor: '#FAF3E0', color: '#854D0E' },
  itemTitle: { fontFamily: typography.heading, fontSize: 16, fontWeight: '600', color: colors.ink },
  patronLine: { fontSize: 11, fontWeight: '600', color: '#8A6A33' },
  itemDesc: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  itemActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  actionBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  actionBtnText: { fontSize: 11, fontWeight: '700', color: colors.ink },
  archiveBtn: { borderColor: '#E8CBC6', backgroundColor: '#FDF6F5' },
  archiveBtnText: { fontSize: 11, fontWeight: '700', color: colors.red },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(22,18,15,0.5)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: colors.paper, borderRadius: radius.lg, maxHeight: '90%', width: '100%', maxWidth: 620, alignSelf: 'center', overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
  modalTitle: { fontFamily: typography.heading, fontSize: 18, fontWeight: '600', color: colors.ink },
  modalClose: { color: colors.wine, fontWeight: '700', fontSize: 13 },
  modalBody: { padding: 16 },
  typeSelectRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  ratingRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 10 },
  ratingLabel: { fontSize: 12, fontWeight: '600', color: colors.ink, marginRight: 4 },
  uploadBox: { padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, gap: 8, marginBottom: 10 },
  editorPreviewWrap: { height: 150, borderRadius: radius.sm, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.sand },
  editorPreview: { width: '100%', height: '100%' },
  publishToggle: { paddingVertical: 10 },
  publishToggleText: { fontSize: 13, fontWeight: '600', color: colors.wine },
});
