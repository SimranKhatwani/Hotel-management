import React, { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ExternalLink, Upload } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { IMAGES } from '../../data/assets';

export default function WebsiteCmsPage() {
  const { tenant, plan } = useOutletContext();
  const { hasPlanFeature, updateHotelCms } = useHotelSaaS();

  const allowed = hasPlanFeature(tenant.id, 'websiteCms');

  const [form, setForm] = useState({
    primaryColor: tenant.cms?.primaryColor || '#542B32',
    accentColor: tenant.cms?.accentColor || '#C4A46A',
    heroHeadline: tenant.cms?.heroHeadline || '',
    heroSubheadline: tenant.cms?.heroSubheadline || '',
    aboutHeading: tenant.cms?.aboutHeading || '',
    aboutCopy: tenant.cms?.aboutCopy || '',
    featuredOfferBanner: tenant.cms?.featuredOfferBanner || '',
    footerNote: tenant.cms?.footerNote || '',
    seoTitle: tenant.cms?.seoTitle || '',
    seoDescription: tenant.cms?.seoDescription || '',
    heroImage: tenant.heroImage || IMAGES.jaipurHero,
    logoUrl: tenant.logoUrl || '',
    description: tenant.description || '',
  });

  if (!allowed) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <h1 className="text-xl font-bold text-slate-900">Website CMS Locked</h1>
        <p className="text-sm text-slate-500">
          Your current <strong>{plan?.name}</strong> subscription does not include Website CMS customization. Upgrade to Professional or Enterprise in Super Admin.
        </p>
      </div>
    );
  }

  const handleLogoFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setForm((prev) => ({ ...prev, logoUrl: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const handlePublish = (e) => {
    e.preventDefault();
    updateHotelCms(
      tenant.id,
      {
        primaryColor: form.primaryColor,
        accentColor: form.accentColor,
        heroHeadline: form.heroHeadline,
        heroSubheadline: form.heroSubheadline,
        aboutHeading: form.aboutHeading,
        aboutCopy: form.aboutCopy,
        featuredOfferBanner: form.featuredOfferBanner,
        footerNote: form.footerNote,
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
      },
      {
        heroImage: form.heroImage,
        logoUrl: form.logoUrl,
        description: form.description,
      }
    );
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Storefront &amp; Editorial
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Public Website CMS
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Changes published here immediately update the live Royal Palace Jaipur storefront.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg shadow-sm"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Open Live Website
        </Link>
      </div>

      <form onSubmit={handlePublish} className="bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-6 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center pb-5 border-b border-[#E6E0D4]">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Brand Primary Color</label>
            <div className="flex items-center gap-2">
              <input type="color" value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="h-9 w-12 rounded border" />
              <input type="text" value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="flex-1 px-2.5 py-1.5 text-xs font-mono border rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Gold / Accent Color</label>
            <div className="flex items-center gap-2">
              <input type="color" value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} className="h-9 w-12 rounded border" />
              <input type="text" value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} className="flex-1 px-2.5 py-1.5 text-xs font-mono border rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Logo Upload</label>
            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
              <Upload className="w-3.5 h-3.5" /> Change Logo
              <input type="file" accept="image/*" onChange={handleLogoFile} className="hidden" />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Hero Banner Photography</label>
            <select
              value={form.heroImage}
              onChange={(e) => setForm({ ...form, heroImage: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              <option value={IMAGES.jaipurHero}>Royal Sandstone Courtyard</option>
              <option value={IMAGES.udaipurHero}>Poolside Marble Terrace</option>
              <option value={IMAGES.mumbaiHero}>Aravalli Heritage Facade</option>
              <option value={IMAGES.suiteInterior}>Presidential Suite Interior</option>
              <option value={IMAGES.fineDining}>Colonnade Fine Dining</option>
              <option value={IMAGES.spaSanctuary}>Ayurvedic Spa Sanctuary</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Hero Headline</label>
            <input type="text" required value={form.heroHeadline} onChange={(e) => setForm({ ...form, heroHeadline: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Hero Subheadline</label>
            <textarea rows={2} value={form.heroSubheadline} onChange={(e) => setForm({ ...form, heroSubheadline: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Top Promotional Offer Strip</label>
            <input type="text" value={form.featuredOfferBanner} onChange={(e) => setForm({ ...form, featuredOfferBanner: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Property Editorial Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">About Section Heading</label>
            <input type="text" value={form.aboutHeading} onChange={(e) => setForm({ ...form, aboutHeading: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">SEO Meta Title</label>
            <input type="text" value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">SEO Meta Description</label>
            <input type="text" value={form.seoDescription} onChange={(e) => setForm({ ...form, seoDescription: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg" />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="px-6 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm">
            Publish CMS Changes
          </button>
        </div>
      </form>
    </div>
  );
}
