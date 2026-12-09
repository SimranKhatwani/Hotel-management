import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { adminApi, websiteImageUrl } from '../../services/hotelBackendApi';
import { extractErrorMessage } from '../../services/apiClients';
import SafeImage from '../../components/common/SafeImage';
import { ConfirmDialog, Modal } from '../../components/common/Modal';

const SECTION_CONFIG = {
  overview: { label: 'Website Overview', types: null },
  dining: { label: 'Dining', types: ['DINING'] },
  wellness: { label: 'Wellness & Experiences', types: ['SPA', 'EXPERIENCE'] },
  spa: { label: 'Spa & Wellness', types: ['SPA'] },
  experiences: { label: 'Experiences & Activities', types: ['EXPERIENCE'] },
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
    galleryImages: [],
    ctaLabel: '',
    ctaDestination: '',
    displayOrder: 0,
    isPublished: false,
    cuisineType: '',
    openingHours: '',
    location: '',
    contact: '',
    facilitiesText: '',
    menuInformation: '',
    menuFileUrl: '',
    treatmentsText: '',
    packagesText: '',
    durationMinutes: '',
    pricingType: 'ENQUIRY',
    price: '',
    availability: '',
    validFrom: '',
    validUntil: '',
    terms: '',
    couponId: '',
    heading: '',
    subheading: '',
    desktopImage: '',
    mobileImage: '',
    contentBlocksText: '',
    patronName: '',
    rating: 5,
  };
}

function formFromItem(item) {
  return {
    ...emptyForm(item.type),
    ...item,
    patronName: item.patronName ?? '',
    rating: item.rating ?? 5,
    facilitiesText: (item.facilities || []).join('\n'),
    treatmentsText: (item.treatments || [])
      .map((entry) => [entry.name, entry.description, entry.durationMinutes || '', entry.price ?? ''].join(' | '))
      .join('\n'),
    packagesText: (item.packages || [])
      .map((entry) => [entry.name, entry.description, entry.durationMinutes || '', entry.price ?? ''].join(' | '))
      .join('\n'),
    contentBlocksText: (item.contentBlocks || [])
      .map((block) => [block.heading, block.body, block.image].join(' | '))
      .join('\n'),
    displayOrder: item.displayOrder ?? 0,
    durationMinutes: item.durationMinutes ?? '',
    price: item.price ?? '',
    validFrom: item.validFrom ? new Date(item.validFrom).toISOString().slice(0, 10) : '',
    validUntil: item.validUntil ? new Date(item.validUntil).toISOString().slice(0, 10) : '',
  };
}

function parseRows(value) {
  return value
    .split('\n')
    .map((row) => row.trim())
    .filter(Boolean)
    .map((row) => {
      const [name = '', description = '', duration = '', price = ''] = row.split('|').map((part) => part.trim());
      return {
        name,
        description,
        durationMinutes: duration ? Number(duration) : null,
        price: price ? Number(price) : null,
      };
    });
}

function serializeForm(form) {
  const contentBlocks = form.contentBlocksText
    .split('\n')
    .map((row) => row.trim())
    .filter(Boolean)
    .map((row) => {
      const [heading = '', body = '', image = ''] = row.split('|').map((part) => part.trim());
      return { heading, body, image };
    });
  return {
    type: form.type,
    title: form.title,
    subtitle: form.subtitle,
    category: form.category,
    pageKey: form.pageKey,
    shortDescription: form.shortDescription,
    description: form.description,
    coverImage: form.coverImage,
    galleryImages: form.galleryImages,
    ctaLabel: form.ctaLabel,
    ctaDestination: form.ctaDestination,
    displayOrder: Number(form.displayOrder || 0),
    isPublished: Boolean(form.isPublished),
    cuisineType: form.cuisineType,
    openingHours: form.openingHours,
    location: form.location,
    contact: form.contact,
    facilities: form.facilitiesText.split('\n').map((entry) => entry.trim()).filter(Boolean),
    menuInformation: form.menuInformation,
    menuFileUrl: form.menuFileUrl,
    treatments: parseRows(form.treatmentsText),
    packages: parseRows(form.packagesText),
    durationMinutes: form.durationMinutes === '' ? null : Number(form.durationMinutes),
    pricingType: form.pricingType,
    price: form.price === '' ? null : Number(form.price),
    availability: form.availability,
    validFrom: form.validFrom || null,
    validUntil: form.validUntil || null,
    terms: form.terms,
    couponId: form.couponId || null,
    heading: form.heading,
    subheading: form.subheading,
    desktopImage: form.desktopImage,
    mobileImage: form.mobileImage,
    contentBlocks,
    patronName: form.patronName,
    rating: Number(form.rating || 5),
  };
}

function AdminContentImage({ src, alt, className }) {
  const [resolved, setResolved] = useState('');

  useEffect(() => {
    if (!src) {
      setResolved('');
      return undefined;
    }

    if (!src.startsWith('/public/website-assets/')) {
      setResolved(websiteImageUrl(src));
      return undefined;
    }

    let cancelled = false;
    let objectUrl = '';
    setResolved('');
    adminApi.getWebsiteAssetPreview(src).then((url) => {
      objectUrl = url;
      if (cancelled) URL.revokeObjectURL(url);
      else setResolved(url);
    }).catch(() => {
      if (!cancelled) setResolved('');
    });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  return resolved
    ? <img src={resolved} alt={alt} className={className} />
    : <div className={`flex items-center justify-center bg-[#F3EFE7] text-[#8A6A33] ${className}`}><ImagePlus className="w-6 h-6" /></div>;
}

function TextInput({ label, value, onChange, type = 'text', required = false, ...props }) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs font-medium text-slate-700">{label}</span>
      <input
        type={type}
        required={required}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-white focus:outline-none focus:border-[#9A6A43]"
        {...props}
      />
    </label>
  );
}

function TextArea({ label, value, onChange, rows = 3, ...props }) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs font-medium text-slate-700">{label}</span>
      <textarea
        rows={rows}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-white focus:outline-none focus:border-[#9A6A43]"
        {...props}
      />
    </label>
  );
}

export default function WebsiteCmsPage() {
  const { section = 'overview' } = useParams();
  const { tenant, plan } = useOutletContext();
  const { auth, state, hasPlanFeature, showToast } = useHotelSaaS();
  const config = SECTION_CONFIG[section] || SECTION_CONFIG.overview;
  const allowed = hasPlanFeature(tenant.id, 'websiteCms');
  const canManage = (auth.adminUser?.permissions || []).includes('website.manage');
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('ACTIVE');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editorError, setEditorError] = useState('');
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [previews, setPreviews] = useState({ cover: '', desktop: '', mobile: '', gallery: [] });
  const [pendingArchive, setPendingArchive] = useState(null);
  const previewUrls = useRef(new Set());

  const loadContent = useCallback(async () => {
    if (!tenant?.id || !allowed) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await adminApi.getWebsiteContent({
        page,
        limit: pagination.limit,
        status,
        ...(config.types?.length ? { type: config.types.join(',') } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      setItems(response?.items || []);
      setPagination(response?.pagination || { page, limit: pagination.limit, total: 0, totalPages: 1 });
    } catch (requestError) {
      setError(extractErrorMessage(requestError, 'Unable to load website content.'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [allowed, config.types, page, pagination.limit, search, status, tenant?.id]);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  useEffect(() => {
    setPage(1);
  }, [section, search, status]);

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const clearPreviews = () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
    setPreviews({ cover: '', desktop: '', mobile: '', gallery: [] });
  };

  const openEditor = (item = null) => {
    clearPreviews();
    setEditingItem(item);
    setForm(item ? formFromItem(item) : emptyForm(config.types?.[0] || 'DINING'));
    setEditorError('');
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    clearPreviews();
    setEditingItem(null);
  };

  const setField = (field, value) => setForm((previous) => ({ ...previous, [field]: value }));

  const uploadImages = async (fileList, target) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (target !== 'gallery' && files.length > 1) {
      setEditorError('Choose one image for this image field.');
      return;
    }
    const invalidFile = files.find((file) =>
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024
    );
    if (invalidFile) {
      setEditorError('Choose JPEG, PNG, or WebP images no larger than 5 MB each.');
      return;
    }

    const localPreviews = files.map((file) => URL.createObjectURL(file));
    localPreviews.forEach((url) => previewUrls.current.add(url));
    setPreviews((previous) => target === 'gallery'
      ? { ...previous, gallery: [...previous.gallery, ...localPreviews] }
      : { ...previous, [target]: localPreviews[0] });
    setUploading(true);
    setEditorError('');
    try {
      const response = await adminApi.uploadWebsiteImages(files);
      const urls = response?.assets?.map((asset) => asset.url) || [];
      if (urls.length !== files.length) throw new Error('The image upload response did not include every uploaded image.');
      if (target === 'gallery') {
        setForm((previous) => ({ ...previous, galleryImages: [...previous.galleryImages, ...urls] }));
      } else {
        setField(target === 'cover' ? 'coverImage' : target === 'desktop' ? 'desktopImage' : 'mobileImage', urls[0]);
        if (target === 'cover' && form.type === 'BANNER') setField('desktopImage', urls[0]);
      }
    } catch (uploadError) {
      setEditorError(extractErrorMessage(uploadError, 'Image upload failed.'));
      localPreviews.forEach((url) => URL.revokeObjectURL(url));
      localPreviews.forEach((url) => previewUrls.current.delete(url));
      if (target !== 'gallery') setPreviews((previous) => ({ ...previous, [target]: '' }));
    } finally {
      setUploading(false);
    }
  };

  const saveContent = async (event) => {
    event.preventDefault();
    setSaving(true);
    setEditorError('');
    try {
      const payload = serializeForm(form);
      if (editingItem) await adminApi.updateWebsiteContent(editingItem._id, payload);
      else await adminApi.createWebsiteContent(payload);
      showToast(editingItem ? 'Website content updated.' : 'Website content created.');
      closeEditor();
      await loadContent();
    } catch (saveError) {
      setEditorError(extractErrorMessage(saveError, 'Unable to save website content.'));
    } finally {
      setSaving(false);
    }
  };

  const setPublished = async (item, isPublished) => {
    try {
      await adminApi.updateWebsiteContent(item._id, { isPublished });
      showToast(isPublished ? 'Content published on the website.' : 'Content unpublished.');
      await loadContent();
    } catch (publishError) {
      setError(extractErrorMessage(publishError, 'Unable to update publish status.'));
    }
  };

  const archiveContent = async () => {
    if (!pendingArchive) return;
    try {
      await adminApi.archiveWebsiteContent(pendingArchive._id);
      showToast('Content archived.');
      setPendingArchive(null);
      await loadContent();
    } catch (archiveError) {
      setError(extractErrorMessage(archiveError, 'Unable to archive this content.'));
    }
  };

  const moveContent = async (index, direction) => {
    const item = items[index];
    const adjacent = items[index + direction];
    if (!item || !adjacent) return;

    const itemOrder = Number(item.displayOrder || 0);
    const adjacentOrder = Number(adjacent.displayOrder || 0);
    const nextItemOrder = itemOrder === adjacentOrder
      ? direction < 0 ? adjacentOrder : adjacentOrder + 1
      : adjacentOrder;
    const nextAdjacentOrder = itemOrder === adjacentOrder
      ? direction < 0 ? adjacentOrder + 1 : adjacentOrder
      : itemOrder;

    try {
      await adminApi.updateWebsiteContent(adjacent._id, { displayOrder: nextAdjacentOrder });
      await adminApi.updateWebsiteContent(item._id, { displayOrder: nextItemOrder });
      await loadContent();
    } catch (reorderError) {
      const message = extractErrorMessage(reorderError, 'Unable to reorder website content.');
      await loadContent();
      setError(message);
    }
  };

  if (!allowed) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <h1 className="text-xl font-bold text-slate-900">Website Management Locked</h1>
        <p className="text-sm text-slate-500">
          Your current <strong>{plan?.name}</strong> subscription does not include Website CMS customization.
        </p>
      </div>
    );
  }

  const itemCounts = items.reduce((counts, item) => {
    counts[item.type] = (counts[item.type] || 0) + 1;
    return counts;
  }, {});
  const contentType = form.type;
  const showDiningFields = contentType === 'DINING';
  const showSpaFields = contentType === 'SPA';
  const showExperienceFields = contentType === 'EXPERIENCE';
  const showOfferFields = contentType === 'OFFER';
  const showPatronFields = contentType === 'PATRON_NOTE';
  const showGalleryFields = contentType === 'GALLERY';
  const showBannerFields = contentType === 'BANNER';
  const showPageFields = contentType === 'PAGE';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Storefront &amp; Editorial
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            {config.label}
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Manage published content for {tenant.name}; changes appear on its public website.
          </p>
        </div>
        <Link
          to={`/?propertyId=${tenant.id}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Preview Website
        </Link>
      </div>

      {error && <div role="alert" className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{error}</div>}

      {section === 'overview' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {CONTENT_TYPES.map(([type, label]) => (
            <div key={type} className="bg-white border border-[#E6E0D4] rounded-xl p-5">
              <div className="text-xs text-[#78716C]">{label}</div>
              <div className="font-serif text-3xl text-[#542B32] mt-2">{itemCounts[type] || 0}</div>
              <div className="text-[11px] text-[#78716C] mt-1">Records in the current results</div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E6E0D4] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl text-[#1C1917]">{section === 'overview' ? 'Recent website content' : config.label}</h2>
            <p className="text-xs text-[#78716C] mt-1">{pagination.total} records · ordered by website display position</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <label className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#78716C]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search content"
                className="w-full sm:w-56 pl-9 pr-3 py-2 text-sm border border-[#E6E0D4] rounded-lg"
              />
            </label>
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-white">
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Archived</option>
              <option value="ALL">All statuses</option>
            </select>
            {canManage && (
              <button type="button" onClick={() => openEditor()} className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#542B32] text-white text-xs font-semibold rounded-lg">
                <Plus className="w-4 h-4" /> Add Content
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-[#78716C]"><LoaderCircle className="w-4 h-4 animate-spin" /> Loading website content…</div>
        ) : !items.length ? (
          <div className="p-12 text-center">
            <Eye className="w-7 h-7 text-[#B6914F] mx-auto mb-3" />
            <h3 className="font-serif text-lg text-[#1C1917]">No content found</h3>
            <p className="text-sm text-[#78716C] mt-1">Create content for this section, then publish it to display it on the website.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFECE4]">
            {items.map((item, index) => (
              <article key={item._id} className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:items-center">
                <AdminContentImage src={item.coverImage || item.desktopImage} alt={item.title} className="w-full sm:w-28 h-24 object-cover rounded-lg border border-[#E6E0D4] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-[#8A6A33] font-semibold">{TYPE_LABELS[item.type]}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${item.status === 'INACTIVE' ? 'bg-slate-100 text-slate-600' : item.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {item.status === 'INACTIVE' ? 'Archived' : item.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg text-[#1C1917] truncate mt-1">{item.title}</h3>
                  {item.type === 'PATRON_NOTE' && (
                    <div className="text-xs text-[#8A6A33] font-medium mt-0.5">
                      {'★'.repeat(Math.min(5, Math.max(1, Number(item.rating || 5))))} · {item.patronName || item.subtitle || 'Verified Patron'}
                    </div>
                  )}
                  <p className="text-xs text-[#78716C] line-clamp-2 mt-1">{item.shortDescription || item.subtitle || item.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#78716C] mr-1">Order {item.displayOrder || 0}</span>
                  {canManage && item.status !== 'INACTIVE' && (
                    <>
                      <button type="button" title="Move up" disabled={!index} onClick={() => moveContent(index, -1)} className="p-2 border border-[#E6E0D4] rounded-lg disabled:opacity-40"><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Move down" disabled={index >= items.length - 1} onClick={() => moveContent(index, 1)} className="p-2 border border-[#E6E0D4] rounded-lg disabled:opacity-40"><ArrowDown className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => setPublished(item, !item.isPublished)} className="px-3 py-2 border border-[#E6E0D4] rounded-lg text-xs font-medium">{item.isPublished ? 'Unpublish' : 'Publish'}</button>
                      <button type="button" onClick={() => openEditor(item)} className="p-2 border border-[#E6E0D4] rounded-lg" aria-label="Edit content"><Pencil className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => setPendingArchive(item)} className="p-2 border border-red-200 text-red-700 rounded-lg" aria-label="Archive content"><Trash2 className="w-3.5 h-3.5" /></button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="px-5 py-4 border-t border-[#E6E0D4] flex items-center justify-between text-xs">
            <span className="text-[#78716C]">Page {pagination.page} of {pagination.totalPages}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="px-3 py-1.5 border border-[#E6E0D4] rounded disabled:opacity-40">Previous</button>
              <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((current) => current + 1)} className="px-3 py-1.5 border border-[#E6E0D4] rounded disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={editorOpen}
        onClose={closeEditor}
        title={editingItem ? 'Edit Website Content' : 'Create Website Content'}
        subtitle="Changes remain a draft until published."
        size="xl"
        footer={
          <>
            <button type="button" onClick={closeEditor} className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CFC2] rounded-lg">Cancel</button>
            <button type="submit" form="website-content-form" disabled={saving || uploading} className="px-5 py-2 text-xs font-semibold text-white bg-[#542B32] rounded-lg disabled:opacity-50">
              {saving ? 'Saving…' : editingItem ? 'Save Changes' : 'Create Content'}
            </button>
          </>
        }
      >
        <form id="website-content-form" onSubmit={saveContent} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            {editorError && <div role="alert" className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg lg:col-span-2">{editorError}</div>}
            <label className="block space-y-1">
              <span className="block text-xs font-medium text-slate-700">Content type</span>
              <select
                value={form.type}
                disabled={Boolean(editingItem) || config.types?.length === 1}
                onChange={(event) => setField('type', event.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-white"
              >
                {(config.types?.length
                  ? CONTENT_TYPES.filter(([type]) => config.types.includes(type))
                  : CONTENT_TYPES
                ).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
              </select>
            </label>
            <TextInput label={showPatronFields ? 'Patron note headline' : showGalleryFields ? 'Photo / Collection title' : 'Title'} value={form.title} onChange={(value) => setField('title', value)} required />
            {showPatronFields && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextInput label="Patron name" value={form.patronName} onChange={(value) => setField('patronName', value)} required placeholder="e.g. Aarav & Meera" />
                <label className="block space-y-1">
                  <span className="block text-xs font-medium text-slate-700">Star rating</span>
                  <select value={form.rating} onChange={(event) => setField('rating', Number(event.target.value))} className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-white">
                    {[5, 4, 3, 2, 1].map((stars) => (
                      <option key={stars} value={stars}>{stars} {stars === 1 ? 'Star' : 'Stars'}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <TextInput label={showPatronFields ? 'Stay / Suite context (optional)' : 'Website display title / subtitle'} value={form.subtitle} onChange={(value) => setField('subtitle', value)} />
            <TextInput label="Category" value={form.category} onChange={(value) => setField('category', value)} placeholder={showGalleryFields ? 'e.g. Architecture, Suites, Dining, Grounds' : 'e.g. Heritage dining, Guided tour'} />
            {showPageFields && <TextInput label="Page key" value={form.pageKey} onChange={(value) => setField('pageKey', value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} required placeholder="home, about, dining, spa, experiences, contact, faq, privacy, terms" />}
            <TextArea label={showPatronFields ? 'Patron quote / reflection' : showGalleryFields ? 'Photo caption' : 'Short description'} value={form.shortDescription} onChange={(value) => setField('shortDescription', value)} rows={showPatronFields ? 3 : 2} />
            {!showPatronFields && <TextArea label="Detailed description" value={form.description} onChange={(value) => setField('description', value)} rows={4} />}

            {!showPatronFields && !showGalleryFields && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextInput label="CTA label" value={form.ctaLabel} onChange={(value) => setField('ctaLabel', value)} />
                <TextInput label="CTA destination (relative path or HTTPS)" value={form.ctaDestination} onChange={(value) => setField('ctaDestination', value)} placeholder="/dining" />
              </div>
            )}
            <TextInput label="Display order" type="number" min="0" value={form.displayOrder} onChange={(value) => setField('displayOrder', value)} />

            <div className="space-y-3 rounded-xl border border-[#E6E0D4] bg-[#FAF8F4] p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#1C1917]">Import Images from Computer</div>
                  <p className="text-[11px] text-[#78716C]">JPEG, PNG, or WebP (max 5 MB each) · Stored directly in MongoDB GridFS</p>
                </div>
                {uploading && <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8A6A33]"><LoaderCircle className="w-3.5 h-3.5 animate-spin" /> Uploading…</span>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col items-center justify-center gap-1.5 px-3 py-4 border border-dashed border-[#C4A46A] rounded-lg bg-white hover:bg-[#F7F3EA] cursor-pointer text-center transition-colors">
                  <Upload className="w-4 h-4 text-[#542B32]" />
                  <span className="text-xs font-semibold text-[#542B32]">{form.coverImage ? 'Replace cover image' : 'Choose cover image'}</span>
                  <span className="text-[11px] text-[#78716C]">Select 1 file from computer</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      uploadImages(event.target.files, 'cover');
                      event.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>

                <label className="flex flex-col items-center justify-center gap-1.5 px-3 py-4 border border-dashed border-[#C4A46A] rounded-lg bg-white hover:bg-[#F7F3EA] cursor-pointer text-center transition-colors">
                  <ImagePlus className="w-4 h-4 text-[#542B32]" />
                  <span className="text-xs font-semibold text-[#542B32]">Add gallery photos</span>
                  <span className="text-[11px] text-[#78716C]">Select up to 10 images at once</span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      uploadImages(event.target.files, 'gallery');
                      event.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {form.coverImage && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-[#E6E0D4] rounded-lg">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AdminContentImage src={form.coverImage} alt="Cover" className="w-10 h-10 rounded object-cover border border-[#E6E0D4] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#1C1917]">Cover image ready</div>
                      <div className="text-[11px] text-[#78716C] truncate">{form.coverImage}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setField('coverImage', '');
                      setPreviews((prev) => ({ ...prev, cover: '' }));
                    }}
                    className="p-1 text-[#78716C] hover:text-red-700"
                    title="Remove cover image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {form.galleryImages.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#57534E]">Uploaded gallery images ({form.galleryImages.length})</div>
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                    {form.galleryImages.map((url, idx) => (
                      <div key={`${url}-${idx}`} className="relative group aspect-square rounded-lg overflow-hidden border border-[#E6E0D4] bg-white">
                        <AdminContentImage src={url} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setField('galleryImages', form.galleryImages.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white opacity-90 hover:opacity-100"
                          title="Remove photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <TextInput label="Or paste Cover image URL (optional)" value={form.coverImage} onChange={(value) => setField('coverImage', value)} placeholder="https://…" />
              <TextArea label="Or paste Gallery image URLs (one per line)" value={form.galleryImages.join('\n')} onChange={(value) => setField('galleryImages', value.split('\n').map((entry) => entry.trim()).filter(Boolean))} rows={2} />
            </div>

            {showDiningFields && (
              <>
                <TextInput label="Cuisine type" value={form.cuisineType} onChange={(value) => setField('cuisineType', value)} />
                <TextInput label="Opening hours" value={form.openingHours} onChange={(value) => setField('openingHours', value)} />
                <TextInput label="Location" value={form.location} onChange={(value) => setField('location', value)} />
                <TextInput label="Contact information" value={form.contact} onChange={(value) => setField('contact', value)} />
                <TextArea label="Facilities (one per line)" value={form.facilitiesText} onChange={(value) => setField('facilitiesText', value)} rows={2} />
                <TextArea label="Menu information" value={form.menuInformation} onChange={(value) => setField('menuInformation', value)} rows={2} />
                <TextInput label="Menu file URL (optional)" value={form.menuFileUrl} onChange={(value) => setField('menuFileUrl', value)} />
              </>
            )}

            {showSpaFields && (
              <>
                <TextInput label="Opening hours" value={form.openingHours} onChange={(value) => setField('openingHours', value)} />
                <TextInput label="Location" value={form.location} onChange={(value) => setField('location', value)} />
                <TextArea label="Facilities (one per line)" value={form.facilitiesText} onChange={(value) => setField('facilitiesText', value)} rows={2} />
                <TextArea label="Treatments (one per line: Name | Details | Minutes | Price)" value={form.treatmentsText} onChange={(value) => setField('treatmentsText', value)} rows={3} />
                <TextArea label="Packages (one per line: Name | Details | Minutes | Price)" value={form.packagesText} onChange={(value) => setField('packagesText', value)} rows={3} />
              </>
            )}

            {showExperienceFields && (
              <>
                <TextInput label="Duration (minutes)" type="number" min="0" value={form.durationMinutes} onChange={(value) => setField('durationMinutes', value)} />
                <TextArea label="Availability information" value={form.availability} onChange={(value) => setField('availability', value)} rows={2} />
                <label className="block space-y-1">
                  <span className="block text-xs font-medium text-slate-700">Pricing</span>
                  <select value={form.pricingType} onChange={(event) => setField('pricingType', event.target.value)} className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-white">
                    <option value="ENQUIRY">Enquiry based</option>
                    <option value="FIXED">Fixed price</option>
                  </select>
                </label>
                {form.pricingType === 'FIXED' && <TextInput label="Price" type="number" min="0" value={form.price} onChange={(value) => setField('price', value)} />}
              </>
            )}

            {showOfferFields && (
              <>
                <TextInput label="Valid from" type="date" value={form.validFrom} onChange={(value) => setField('validFrom', value)} />
                <TextInput label="Valid until" type="date" value={form.validUntil} onChange={(value) => setField('validUntil', value)} />
                <TextArea label="Terms and conditions" value={form.terms} onChange={(value) => setField('terms', value)} rows={3} />
                <label className="block space-y-1">
                  <span className="block text-xs font-medium text-slate-700">Associated booking coupon (optional)</span>
                  <select value={form.couponId || ''} onChange={(event) => setField('couponId', event.target.value)} className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-white">
                    <option value="">Promotional content only</option>
                    {state.coupons.filter((coupon) => coupon.active).map((coupon) => <option key={coupon.id} value={coupon.id}>{coupon.code} — {coupon.title}</option>)}
                  </select>
                </label>
              </>
            )}

            {showBannerFields && (
              <>
                <TextInput label="Banner heading" value={form.heading} onChange={(value) => setField('heading', value)} />
                <TextArea label="Banner subheading" value={form.subheading} onChange={(value) => setField('subheading', value)} rows={2} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="block text-xs font-medium text-slate-700">Upload desktop banner image</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => uploadImages(event.target.files, 'desktop')} className="w-full text-xs" />
                  </label>
                  <label className="block space-y-1">
                    <span className="block text-xs font-medium text-slate-700">Upload mobile banner image</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => uploadImages(event.target.files, 'mobile')} className="w-full text-xs" />
                  </label>
                </div>
                <TextInput label="Desktop image URL (optional)" value={form.desktopImage} onChange={(value) => setField('desktopImage', value)} />
                <TextInput label="Mobile image URL (optional)" value={form.mobileImage} onChange={(value) => setField('mobileImage', value)} />
              </>
            )}

            {showPageFields && (
              <TextArea label="Structured sections (one per line: Heading | Body | Optional image URL)" value={form.contentBlocksText} onChange={(value) => setField('contentBlocksText', value)} rows={5} />
            )}

            <label className="flex items-center gap-2 text-sm text-[#44403C]">
              <input type="checkbox" checked={form.isPublished} onChange={(event) => setField('isPublished', event.target.checked)} />
              Publish immediately
            </label>
          </div>

          <aside className="bg-[#FAF8F4] border border-[#E6E0D4] rounded-xl p-4 h-fit lg:sticky lg:top-4">
            <div className="text-xs uppercase tracking-wider text-[#8A6A33] font-semibold mb-3">Content preview</div>
            {(previews.cover || previews.desktop || previews.mobile || form.coverImage || form.desktopImage || form.mobileImage) ? (
              (previews.cover || previews.desktop || previews.mobile)
                ? <img src={previews.cover || previews.desktop || previews.mobile} alt="" className="w-full aspect-[16/9] object-cover rounded-lg mb-4" />
                : <AdminContentImage src={form.coverImage || form.desktopImage || form.mobileImage} alt={form.title} className="w-full aspect-[16/9] object-cover rounded-lg mb-4" />
            ) : (
              <div className="w-full aspect-[16/9] rounded-lg bg-[#EAE3D7] flex items-center justify-center text-[#8A6A33] mb-4"><ImagePlus className="w-8 h-8" /></div>
            )}
            <div className="text-xs text-[#8A6A33] font-semibold">
              {showPatronFields
                ? `${'★'.repeat(Math.min(5, Math.max(1, Number(form.rating || 5))))} · ${form.patronName || 'Patron Name'}`
                : (form.subtitle || form.category || TYPE_LABELS[form.type])}
            </div>
            <h3 className="font-serif text-2xl text-[#1C1917] mt-1">{form.title || 'Content title'}</h3>
            <p className="text-sm text-[#57534E] mt-2 whitespace-pre-wrap">{form.shortDescription || form.description || 'Your published description will appear here.'}</p>
            {previews.gallery.length > 0 && (
              <div className="grid grid-cols-4 gap-2 mt-4">
                {previews.gallery.slice(0, 4).map((url) => <img key={url} src={url} alt="" className="aspect-square object-cover rounded" />)}
              </div>
            )}
            {form.ctaLabel && <div className="mt-4 text-xs font-semibold text-[#542B32]">{form.ctaLabel} →</div>}
            <p className="text-[11px] text-[#78716C] mt-4">This preview is only visible in the admin until you publish the content.</p>
          </aside>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingArchive)}
        onClose={() => setPendingArchive(null)}
        onConfirm={archiveContent}
        title="Archive Website Content?"
        message={`“${pendingArchive?.title || ''}” will be unpublished and removed from the public website. It can remain in the archive for reference.`}
        confirmLabel="Archive Content"
      />
    </div>
  );
}
