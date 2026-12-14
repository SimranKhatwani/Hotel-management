import React from 'react';
import { Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Minus, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import { colors } from '../theme';
import { Button, Card, Field, HotelImage, Notice } from '../components/ui';
import {
  addDays,
  adminStyles,
  formatShortDate,
  FormModal,
  money,
  refId,
  refObj,
  SelectChips,
  StatusChip,
  toIsoDate,
} from './adminShared';
import AdminRestaurantPanel from './AdminRestaurantPanel';

function statusTone(status) {
  const s = String(status || '').toUpperCase();
  if (['AVAILABLE', 'ACTIVE', 'PAID', 'DELIVERED', 'COMPLETED', 'ISSUED', 'OPEN'].includes(s)) return 'green';
  if (['RESERVED', 'OCCUPIED', 'IN_PREPARATION', 'PREPARING', 'PARTIAL'].includes(s)) return 'wine';
  if (['CLEANING', 'PENDING', 'UNPAID'].includes(s)) return 'amber';
  if (['MAINTENANCE', 'OUT_OF_SERVICE', 'INACTIVE', 'CANCELLED', 'REFUNDED'].includes(s)) return 'red';
  return 'neutral';
}

export function AdminPropertyView({
  moduleId,
  data,
  helpers,
  mutating,
  search,
  setSearch,
  filter,
  setFilter,
  modalState,
  setModalState,
  runAction,
  canEdit,
}) {
  const { openForm, form, setForm, closeForm } = modalState;

  if (moduleId === 'hotel-profile') {
    const profile = data.profile || {};
    const draft = form._profileLoaded ? form : {
      _profileLoaded: true,
      hotelName: profile.hotelName || profile.name || '',
      tagline: profile.tagline || '',
      description: profile.description || '',
      email: profile.email || '',
      phone: profile.phone || '',
      address: profile.address || '',
      city: profile.city || '',
      state: profile.state || '',
      GSTIN: profile.GSTIN || '',
      gstRate: String(profile.gstRate ?? 12),
      checkInTime: profile.checkInTime || '14:00',
      checkOutTime: profile.checkOutTime || '11:00',
      isPublished: profile.isPublished !== false,
    };

    const updateField = (key, val) => setForm((prev) => ({ ...draft, ...prev, _profileLoaded: true, [key]: val }));

    return (
      <Card>
        <View style={adminStyles.rowBetween}>
          <Text style={adminStyles.cardTitle}>{draft.hotelName || 'Hotel Profile'}</Text>
          <StatusChip label={draft.isPublished ? 'Published Live' : 'Draft'} tone={draft.isPublished ? 'green' : 'amber'} />
        </View>
        <Text style={adminStyles.cardSub}>Changes save directly to your live hotel property record.</Text>
        <View style={{ marginTop: 12 }}>
          <Field label="Hotel / Palace Name" value={draft.hotelName} onChangeText={(v) => updateField('hotelName', v)} />
          <Field label="Tagline" value={draft.tagline} onChangeText={(v) => updateField('tagline', v)} placeholder="Heritage luxury in…" />
          <Field label="Description" value={draft.description} onChangeText={(v) => updateField('description', v)} multiline />
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}>
              <Field label="Contact Email" value={draft.email} onChangeText={(v) => updateField('email', v)} autoCapitalize="none" />
            </View>
            <View style={adminStyles.halfCol}>
              <Field label="Contact Phone" value={draft.phone} onChangeText={(v) => updateField('phone', v)} keyboardType="phone-pad" />
            </View>
          </View>
          <Field label="Street Address" value={draft.address} onChangeText={(v) => updateField('address', v)} />
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}>
              <Field label="City" value={draft.city} onChangeText={(v) => updateField('city', v)} />
            </View>
            <View style={adminStyles.halfCol}>
              <Field label="State" value={draft.state} onChangeText={(v) => updateField('state', v)} />
            </View>
          </View>
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}>
              <Field label="GSTIN" value={draft.GSTIN} onChangeText={(v) => updateField('GSTIN', v)} autoCapitalize="characters" />
            </View>
            <View style={adminStyles.halfCol}>
              <Field label="GST Rate (%)" value={draft.gstRate} onChangeText={(v) => updateField('gstRate', v)} keyboardType="number-pad" />
            </View>
          </View>
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}>
              <Field label="Check-in Time" value={draft.checkInTime} onChangeText={(v) => updateField('checkInTime', v)} />
            </View>
            <View style={adminStyles.halfCol}>
              <Field label="Check-out Time" value={draft.checkOutTime} onChangeText={(v) => updateField('checkOutTime', v)} />
            </View>
          </View>
          <View style={[adminStyles.rowBetween, { marginBottom: 12 }]}>
            <Text style={adminStyles.metaText}>Visible on Public Website &amp; App</Text>
            <Switch value={Boolean(draft.isPublished)} onValueChange={(v) => updateField('isPublished', v)} trackColor={{ true: colors.wine, false: colors.line }} />
          </View>
          {canEdit && (
            <Button
              title={mutating ? 'Saving Profile…' : 'Save Hotel Profile'}
              busy={mutating}
              onPress={() => runAction(() => helpers.saveHotelProfile({
                hotelName: draft.hotelName,
                tagline: draft.tagline,
                description: draft.description,
                email: draft.email,
                phone: draft.phone,
                address: draft.address,
                city: draft.city,
                state: draft.state,
                GSTIN: draft.GSTIN || null,
                gstRate: draft.gstRate !== '' ? Number(draft.gstRate) : 12,
                checkInTime: draft.checkInTime,
                checkOutTime: draft.checkOutTime,
                isPublished: Boolean(draft.isPublished),
              }))}
            />
          )}
        </View>
      </Card>
    );
  }

  if (moduleId === 'room-categories') {
    const categories = data.categories || [];
    return (
      <>
        {canEdit && (
          <View style={adminStyles.headerActions}>
            <Text style={adminStyles.cardSub}>{categories.length} room category(ies)</Text>
            <Pressable
              onPress={() => openForm('category', { id: null, name: '', description: '', basePrice: '3500', breakfastPrice: '600', maxOccupancy: '2', bedConfiguration: 'King Bed', totalRooms: '1', images: [], imageUrlDraft: '' })}
              style={adminStyles.actionBtn}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Plus size={14} color={colors.white} />
                <Text style={adminStyles.actionBtnText}>Add Category</Text>
              </View>
            </Pressable>
          </View>
        )}

        {!categories.length && <Notice>No room categories configured yet.</Notice>}
        {categories.map((cat) => {
          const total = Number(cat.totalRooms || 0);
          const avail = cat.availableRooms !== undefined ? cat.availableRooms : total;
          return (
            <Card key={cat._id} style={{ padding: 12 }}>
              <View style={adminStyles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={adminStyles.cardTitle} numberOfLines={1}>{cat.name}</Text>
                  <Text style={adminStyles.cardSub}>
                    {cat.bedConfiguration || 'Suite'} · Max {cat.maxOccupancy || 2} guests
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={adminStyles.cardPrice}>{money(cat.basePrice)}/n</Text>
                  <Text style={adminStyles.cardSub}>+{money(cat.breakfastPrice ?? 600)}/n breakfast</Text>
                </View>
              </View>
              <View style={[adminStyles.wrapRow, { justifyContent: 'space-between' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <StatusChip label={`${total} ${total === 1 ? 'Room' : 'Rooms'} Present`} tone="wine" />
                  <StatusChip label={`${avail} Avail`} tone="green" />
                  {(cat.images?.length || 0) > 1 && <StatusChip label={`${cat.images.length} Photos`} tone="amber" />}
                </View>
                {canEdit && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={adminStyles.stepperBox}>
                      <Pressable
                        onPress={() => total > 0 && runAction(() => helpers.updateRoomCategory(cat._id, { totalRooms: total - 1 }))}
                        style={adminStyles.stepperBtn}
                        disabled={mutating || total <= 0}
                      >
                        <Minus size={12} color={colors.wine} />
                      </Pressable>
                      <Text style={adminStyles.stepperVal}>{total}</Text>
                      <Pressable
                        onPress={() => runAction(() => helpers.updateRoomCategory(cat._id, { totalRooms: total + 1 }))}
                        style={adminStyles.stepperBtn}
                        disabled={mutating}
                      >
                        <Plus size={12} color={colors.wine} />
                      </Pressable>
                    </View>
                    <Pressable
                      onPress={() => openForm('category', {
                        id: cat._id,
                        name: cat.name || '',
                        description: cat.description || '',
                        basePrice: String(cat.basePrice || ''),
                        breakfastPrice: String(cat.breakfastPrice ?? 600),
                        maxOccupancy: String(cat.maxOccupancy || 2),
                        bedConfiguration: cat.bedConfiguration || 'King Bed',
                        totalRooms: String(total),
                        images: Array.isArray(cat.images) ? cat.images.slice(0, 3) : [],
                        imageUrlDraft: '',
                      })}
                      style={adminStyles.secondaryBtn}
                    >
                      <Pencil size={13} color={colors.wine} />
                    </Pressable>
                    <Pressable onPress={() => runAction(() => helpers.deleteRoomCategory(cat._id))} style={adminStyles.dangerBtn} disabled={mutating}>
                      <Trash2 size={13} color={colors.red} />
                    </Pressable>
                  </View>
                )}
              </View>
            </Card>
          );
        })}

        <FormModal
          visible={modalState.activeModal === 'category'}
          title={form.id ? 'Edit Room Category' : 'Add Room Category'}
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.name?.trim()) return;
            const body = {
              name: form.name.trim(),
              description: form.description || '',
              basePrice: Number(form.basePrice || 0),
              breakfastPrice: Number(form.breakfastPrice || 0),
              maxOccupancy: Number(form.maxOccupancy || 2),
              bedConfiguration: form.bedConfiguration || 'King Bed',
              totalRooms: Number(form.totalRooms || 0),
              images: Array.isArray(form.images) ? form.images.filter(Boolean).slice(0, 3) : [],
            };
            return runAction(async () => {
              if (form.id) await helpers.updateRoomCategory(form.id, body);
              else await helpers.createRoomCategory(body);
              closeForm();
            });
          }}
        >
          <Field label="Category Name *" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}>
              <Field label="Room Tariff (₹/n) *" value={form.basePrice} onChangeText={(v) => setForm({ ...form, basePrice: v })} keyboardType="number-pad" />
            </View>
            <View style={adminStyles.halfCol}>
              <Field label="Breakfast (₹/n)" value={form.breakfastPrice} onChangeText={(v) => setForm({ ...form, breakfastPrice: v })} keyboardType="number-pad" />
            </View>
          </View>
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}>
              <Field label="Rooms Present" value={form.totalRooms} onChangeText={(v) => setForm({ ...form, totalRooms: v })} keyboardType="number-pad" />
            </View>
            <View style={adminStyles.halfCol}>
              <Field label="Max Guests" value={form.maxOccupancy} onChangeText={(v) => setForm({ ...form, maxOccupancy: v })} keyboardType="number-pad" />
            </View>
          </View>
          <Field label="Bed Type" value={form.bedConfiguration} onChangeText={(v) => setForm({ ...form, bedConfiguration: v })} />
          <Field label="Description" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} multiline />
          <View style={{ marginTop: 4, marginBottom: 10 }}>
            <Text style={adminStyles.chipFieldLabel}>Category Images ({(form.images || []).length}/3)</Text>
            {(form.images || []).length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                {(form.images || []).map((imgUrl, idx) => (
                  <View key={`${imgUrl}-${idx}`} style={{ marginRight: 8, position: 'relative' }}>
                    <HotelImage uri={imgUrl} style={{ width: 88, height: 64, borderRadius: 8 }} fallback="PHOTO" />
                    <Pressable
                      onPress={() => setForm({ ...form, images: (form.images || []).filter((_, i) => i !== idx) })}
                      style={{ position: 'absolute', top: 3, right: 3, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <X size={12} color="#fff" />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}
            {(form.images || []).length < 3 && (
              <View style={{ gap: 8 }}>
                {Platform.OS === 'web' && (
                  <View style={adminStyles.secondaryBtn}>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []).slice(0, 3 - (form.images || []).length);
                        e.target.value = '';
                        if (!files.length) return;
                        const fd = new FormData();
                        files.forEach((f) => fd.append('images', f));
                        const res = await helpers.uploadWebsiteImages(fd);
                        const urls = (res?.assets || res?.images || res?.files || res?.urls || []).map((x) => (typeof x === 'string' ? x : x?.url || x?.path)).filter(Boolean);
                        if (urls.length) setForm((prev) => ({ ...prev, images: [...(prev.images || []), ...urls].slice(0, 3) }));
                      }}
                    />
                  </View>
                )}
                <View style={adminStyles.chipWrap}>
                  {[
                    { label: '+ Suite', value: '/images/rooms/suite_presidential_interior_1796214926045.jpg' },
                    { label: '+ Palace', value: '/images/hotels/hero_royal_palace_jaipur_1796214924065.jpg' },
                    { label: '+ Terrace', value: '/images/hotels/hero_lakeview_udaipur_1796214923919.jpg' },
                  ].map((p) => {
                    const added = (form.images || []).includes(p.value);
                    return (
                      <Pressable
                        key={p.label}
                        disabled={added}
                        onPress={() => setForm({ ...form, images: [...(form.images || []), p.value].slice(0, 3) })}
                        style={[adminStyles.choiceChip, added && { opacity: 0.45 }]}
                      >
                        <Text style={adminStyles.choiceChipText}>{p.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        </FormModal>
      </>
    );
  }

  if (moduleId === 'rooms') {
    const rooms = data.rooms || [];
    const categories = data.categories || [];
    const statuses = ['ALL', 'AVAILABLE', 'RESERVED', 'OCCUPIED', 'CLEANING', 'MAINTENANCE', 'OUT_OF_SERVICE'];
    const filtered = rooms.filter((r) => {
      const st = String(r.status || '').toUpperCase();
      if (filter && filter !== 'ALL' && st !== filter) return false;
      if (search.trim() && !String(r.roomNumber || '').toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    });

    const openRoomModal = (room = null) => {
      openForm('room', {
        id: room?._id || null,
        roomNumber: room?.roomNumber || '',
        floor: String(room?.floor || 'Floor 1'),
        categoryId: refId(room?.category) || refId(room?.categoryId) || categories[0]?._id || '',
        priceOverride: room?.priceOverride ? String(room.priceOverride) : '',
        notes: room?.description || room?.notes || '',
        currentStatus: String(room?.status || 'AVAILABLE').toUpperCase(),
        status: String(room?.status || 'AVAILABLE').toUpperCase(),
      });
    };

    const submitRoom = async () => {
      if (!form.roomNumber?.trim() || !form.categoryId) return;
      const body = {
        categoryId: form.categoryId,
        roomNumber: form.roomNumber.trim(),
        floor: form.floor?.trim() || 'Floor 1',
        priceOverride: form.priceOverride ? Number(form.priceOverride) : null,
        description: form.notes || '',
      };
      await runAction(async () => {
        if (form.id) {
          await helpers.updateRoom(form.id, body);
          if (form.status && form.status !== form.currentStatus && ['AVAILABLE', 'CLEANING', 'MAINTENANCE', 'OUT_OF_SERVICE'].includes(form.status)) {
            await helpers.updateRoomStatus(form.id, form.status);
          }
        } else {
          await helpers.createRoom({ ...body, status: form.status || 'AVAILABLE' });
        }
        closeForm();
      });
    };

    return (
      <>
        <View style={adminStyles.headerActions}>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Field label="Search room #" value={search} onChangeText={setSearch} placeholder="e.g. 101" />
          </View>
          {canEdit && (
            <Pressable onPress={() => openRoomModal(null)} style={adminStyles.actionBtn}>
              <Text style={adminStyles.actionBtnText}>+ Add Room</Text>
            </Pressable>
          )}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={adminStyles.filterRow}>
          {statuses.map((s) => (
            <Pressable key={s} onPress={() => setFilter(s)} style={[adminStyles.filterChip, (filter || 'ALL') === s && adminStyles.filterChipActive]}>
              <Text style={[adminStyles.filterChipText, (filter || 'ALL') === s && adminStyles.filterChipTextActive]}>
                {s === 'ALL' ? `All (${rooms.length})` : s.replaceAll('_', ' ')}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {!filtered.length && <Notice>No rooms matched this filter.</Notice>}
        {filtered.map((room) => {
          const st = String(room.status || 'AVAILABLE').toUpperCase();
          const upcoming = Array.isArray(room.activeBookings) ? room.activeBookings : [];
          const catObj = room.category || refObj(room.categoryId);
          return (
            <Card key={room._id}>
              <View style={adminStyles.rowBetween}>
                <View>
                  <Text style={adminStyles.cardTitle}>Room {room.roomNumber}</Text>
                  <Text style={adminStyles.cardSub}>
                    {catObj?.name || 'Suite'} · {room.floor || 'Floor 1'}
                    {room.priceOverride ? ` · Override ${money(room.priceOverride)}` : ''}
                  </Text>
                </View>
                <StatusChip label={st.replaceAll('_', ' ')} tone={statusTone(st)} />
              </View>
              <View style={[adminStyles.wrapRow, { marginTop: 6 }]}>
                {room.isAvailableToday !== undefined && (
                  <StatusChip label={room.isAvailableToday ? 'Available Today' : 'Booked Today'} tone={room.isAvailableToday ? 'green' : 'wine'} />
                )}
                {upcoming.map((b) => (
                  <StatusChip
                    key={b.bookingId || b.bookingNumber}
                    label={`${b.bookingNumber || 'Booking'}: ${formatShortDate(b.checkIn)}–${formatShortDate(b.checkOut)}`}
                    tone="amber"
                  />
                ))}
              </View>
              {canEdit && (
                <View style={adminStyles.wrapRow}>
                  <Pressable onPress={() => openRoomModal(room)} style={adminStyles.secondaryBtn}>
                    <Text style={adminStyles.secondaryBtnText}>Edit Room</Text>
                  </Pressable>
                  {['AVAILABLE', 'CLEANING', 'MAINTENANCE', 'OUT_OF_SERVICE']
                    .filter((next) => next !== st)
                    .slice(0, 2)
                    .map((next) => (
                      <Pressable
                        key={next}
                        onPress={() => runAction(() => helpers.updateRoomStatus(room._id, next))}
                        style={adminStyles.secondaryBtn}
                        disabled={mutating}
                      >
                        <Text style={adminStyles.secondaryBtnText}>{next.replaceAll('_', ' ')}</Text>
                      </Pressable>
                    ))}
                  <Pressable onPress={() => runAction(() => helpers.deleteRoom(room._id))} style={adminStyles.dangerBtn} disabled={mutating}>
                    <Text style={adminStyles.dangerBtnText}>Delete</Text>
                  </Pressable>
                </View>
              )}
            </Card>
          );
        })}

        <FormModal visible={modalState.activeModal === 'room'} title={form.id ? `Edit Room ${form.roomNumber}` : 'Add Room'} onClose={closeForm} onSubmit={submitRoom} busy={mutating}>
          <Field label="Room Number *" value={form.roomNumber} onChangeText={(v) => setForm({ ...form, roomNumber: v })} />
          <Field label="Floor" value={form.floor} onChangeText={(v) => setForm({ ...form, floor: v })} />
          <SelectChips label="Room Category *" options={categories} value={form.categoryId} onChange={(v) => setForm({ ...form, categoryId: v })} getValue={(c) => c._id} getLabel={(c) => c.name} />
          <Field label="Price Override (₹ optional)" value={form.priceOverride} onChangeText={(v) => setForm({ ...form, priceOverride: v })} keyboardType="number-pad" />
          <Field label="Housekeeping / Property Notes" value={form.notes} onChangeText={(v) => setForm({ ...form, notes: v })} multiline />
          <SelectChips
            label={form.currentStatus === 'RESERVED' || form.currentStatus === 'OCCUPIED' ? `Status (${form.currentStatus} — keep or override manually)` : 'Room Status'}
            options={['AVAILABLE', 'CLEANING', 'MAINTENANCE', 'OUT_OF_SERVICE']}
            value={form.status}
            onChange={(v) => setForm({ ...form, status: v })}
          />
        </FormModal>
      </>
    );
  }

  if (moduleId === 'pricing') {
    const rates = data.rates || [];
    const categories = data.categories || [];
    return (
      <>
        {canEdit && (
          <View style={adminStyles.headerActions}>
            <Text style={adminStyles.cardSub}>{rates.length} seasonal rate rule(s)</Text>
            <Pressable
              onPress={() => openForm('rate', { id: null, name: '', categoryId: 'ALL', price: '15', rateType: 'PERCENTAGE', daysOfWeek: [], startDate: toIsoDate(new Date()), endDate: addDays(toIsoDate(new Date()), 30), status: 'ACTIVE' })}
              style={adminStyles.actionBtn}
            >
              <Text style={adminStyles.actionBtnText}>+ Add Rate Rule</Text>
            </Pressable>
          </View>
        )}
        {!rates.length && <Notice>No seasonal rates configured yet.</Notice>}
        {rates.map((r) => {
          const st = String(r.status || 'ACTIVE').toUpperCase();
          return (
            <Card key={r._id}>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>{r.name || 'Rate Rule'}</Text>
                <StatusChip label={st} tone={statusTone(st)} />
              </View>
              <Text style={adminStyles.cardSub}>
                {r.category?.name || refObj(r.categoryId)?.name || 'Category'} · {formatShortDate(r.startDate)} → {formatShortDate(r.endDate)}
              </Text>
              <Text style={adminStyles.cardPrice}>
                {r.rateType === 'PERCENTAGE' ? `${Number(r.price) > 0 ? '+' : ''}${r.price}% adjustment` : `Fixed ${money(r.price)} / night`}
              </Text>
              {Array.isArray(r.daysOfWeek) && r.daysOfWeek.length > 0 && (
                <Text style={adminStyles.cardSub}>
                  Days: {r.daysOfWeek.map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).filter(Boolean).join(', ')}
                </Text>
              )}
              {canEdit && (
                <View style={adminStyles.wrapRow}>
                  <Pressable
                    onPress={() => runAction(() => helpers.updateRate(r._id, { status: st === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }))}
                    style={adminStyles.secondaryBtn}
                    disabled={mutating}
                  >
                    <Text style={adminStyles.secondaryBtnText}>{st === 'ACTIVE' ? 'Deactivate' : 'Activate'}</Text>
                  </Pressable>
                  <Pressable onPress={() => runAction(() => helpers.deleteRate(r._id))} style={adminStyles.dangerBtn} disabled={mutating}>
                    <Text style={adminStyles.dangerBtnText}>Delete</Text>
                  </Pressable>
                </View>
              )}
            </Card>
          );
        })}

        <FormModal
          visible={modalState.activeModal === 'rate'}
          title="Add Dynamic Rate Rule"
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.name?.trim()) return;
            const targetCats = form.categoryId === 'ALL' ? categories.map((c) => c._id) : [form.categoryId];
            if (!targetCats.length) return;
            const daysOfWeek = Array.isArray(form.daysOfWeek) ? form.daysOfWeek : [];
            return runAction(async () => {
              await Promise.all(targetCats.map((catId) => helpers.createRate({
                name: form.name.trim(),
                categoryId: catId,
                price: Number(form.price || 0),
                rateType: form.rateType,
                daysOfWeek,
                priority: daysOfWeek.length > 0 ? 5 : 0,
                startDate: form.startDate,
                endDate: form.endDate,
                status: 'ACTIVE',
              })));
              closeForm();
            });
          }}
        >
          <Field label="Rule Name *" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="e.g. Weekend Surge" />
          <SelectChips
            label="Category *"
            options={[{ _id: 'ALL', name: 'All Categories' }, ...categories]}
            value={form.categoryId || 'ALL'}
            onChange={(v) => setForm({ ...form, categoryId: v })}
            getValue={(c) => c._id}
            getLabel={(c) => c.name}
          />
          <SelectChips
            label="Schedule Preset"
            options={['ALL_DAYS', 'WEEKEND']}
            value={(form.daysOfWeek || []).length > 0 ? 'WEEKEND' : 'ALL_DAYS'}
            onChange={(v) => setForm({ ...form, daysOfWeek: v === 'WEEKEND' ? [0, 5, 6] : [] })}
            getLabel={(v) => v === 'WEEKEND' ? 'Weekends (Fri-Sun)' : 'All Days'}
          />
          <SelectChips label="Rate Type" options={['PERCENTAGE', 'FIXED']} value={form.rateType} onChange={(v) => setForm({ ...form, rateType: v })} getLabel={(v) => v === 'PERCENTAGE' ? '% Adjust' : 'Fixed Nightly Rate (₹)'} />
          <Field label={form.rateType === 'PERCENTAGE' ? 'Percentage Change (e.g. 20 or -10)' : 'Override Nightly Rate (₹)'} value={form.price} onChangeText={(v) => setForm({ ...form, price: v })} keyboardType="number-pad" />
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}><Field label="Start Date" value={form.startDate} onChangeText={(v) => setForm({ ...form, startDate: v })} /></View>
            <View style={adminStyles.halfCol}><Field label="End Date" value={form.endDate} onChangeText={(v) => setForm({ ...form, endDate: v })} /></View>
          </View>
        </FormModal>
      </>
    );
  }

  if (moduleId === 'coupons') {
    const coupons = data.coupons || [];
    const formatCond = (c) => {
      if (c?.conditionType === 'FIRST_BOOKING') return 'First Booking Only (1×)';
      if (c?.perUserLimit) return `Max ${c.perUserLimit}× per guest`;
      return 'Any Booking · Unlimited';
    };
    return (
      <>
        {canEdit && (
          <View style={adminStyles.headerActions}>
            <Text style={adminStyles.cardSub}>{coupons.length} promo coupon(s)</Text>
            <Pressable
              onPress={() => openForm('coupon', {
                _id: null,
                code: '',
                title: '',
                discountType: 'PERCENTAGE',
                discountValue: '15',
                minimumBookingAmount: '0',
                maximumDiscount: '',
                conditionType: 'NONE',
                perUserLimit: '',
                usageLimit: '',
                validFrom: toIsoDate(new Date()),
                validUntil: addDays(toIsoDate(new Date()), 60),
              })}
              style={adminStyles.actionBtn}
            >
              <Text style={adminStyles.actionBtnText}>+ Create Coupon</Text>
            </Pressable>
          </View>
        )}
        {!coupons.length && <Notice>No promotional coupons yet.</Notice>}
        {coupons.map((c) => {
          const st = String(c.status || 'ACTIVE').toUpperCase();
          return (
            <Card key={c._id}>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>{c.code}</Text>
                <StatusChip label={st} tone={statusTone(st)} />
              </View>
              <Text style={adminStyles.cardPrice}>
                {c.discountType === 'PERCENTAGE' ? `${c.discountValue}% off` : `${money(c.discountValue)} off`}
              </Text>
              <Text style={adminStyles.cardSub}>
                Condition: {formatCond(c)} · Min {money(c.minimumBookingAmount)} · Till {formatShortDate(c.validUntil)}
              </Text>
              {canEdit && (
                <View style={adminStyles.wrapRow}>
                  <Pressable
                    onPress={() => openForm('coupon', {
                      _id: c._id,
                      code: c.code || '',
                      title: c.title || '',
                      discountType: c.discountType || 'PERCENTAGE',
                      discountValue: String(c.discountValue || 10),
                      minimumBookingAmount: String(c.minimumBookingAmount || 0),
                      maximumDiscount: c.maximumDiscount ? String(c.maximumDiscount) : '',
                      conditionType: c.conditionType || 'NONE',
                      perUserLimit: c.perUserLimit ? String(c.perUserLimit) : '',
                      usageLimit: c.usageLimit ? String(c.usageLimit) : '',
                      validFrom: toIsoDate(c.validFrom),
                      validUntil: toIsoDate(c.validUntil),
                      status: st,
                    })}
                    style={adminStyles.secondaryBtn}
                    disabled={mutating}
                  >
                    <Text style={adminStyles.secondaryBtnText}>Edit</Text>
                  </Pressable>
                  <Pressable onPress={() => runAction(() => helpers.updateCoupon(c._id, { status: st === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }))} style={adminStyles.secondaryBtn} disabled={mutating}>
                    <Text style={adminStyles.secondaryBtnText}>{st === 'ACTIVE' ? 'Pause' : 'Activate'}</Text>
                  </Pressable>
                  <Pressable onPress={() => runAction(() => helpers.deleteCoupon(c._id))} style={adminStyles.dangerBtn} disabled={mutating}>
                    <Text style={adminStyles.dangerBtnText}>Delete</Text>
                  </Pressable>
                </View>
              )}
            </Card>
          );
        })}

        <FormModal
          visible={modalState.activeModal === 'coupon'}
          title={form._id ? 'Edit Promotional Coupon' : 'Create Promotional Coupon'}
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.code?.trim()) return;
            const cond = String(form.conditionType || 'NONE').toUpperCase();
            const payload = {
              code: form.code.trim().toUpperCase(),
              title: form.title?.trim() || `${form.code.trim().toUpperCase()} Offer`,
              discountType: form.discountType,
              discountValue: Number(form.discountValue || 10),
              minimumBookingAmount: Number(form.minimumBookingAmount || 0),
              maximumDiscount: form.maximumDiscount ? Number(form.maximumDiscount) : null,
              conditionType: cond,
              perUserLimit: cond === 'FIRST_BOOKING' ? 1 : form.perUserLimit ? Number(form.perUserLimit) : null,
              usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
              validFrom: form.validFrom,
              validUntil: form.validUntil,
              status: form.status || 'ACTIVE',
            };
            return runAction(async () => {
              if (form._id) {
                await helpers.updateCoupon(form._id, payload);
              } else {
                await helpers.createCoupon(payload);
              }
              closeForm();
            });
          }}
        >
          <Field label="Coupon Code *" value={form.code} onChangeText={(v) => setForm({ ...form, code: v })} autoCapitalize="characters" placeholder="HERITAGE15" editable={!form._id} />
          <Field label="Offer Title" value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="Welcome First Stay Offer" />
          <SelectChips label="Discount Type" options={['PERCENTAGE', 'FIXED']} value={form.discountType} onChange={(v) => setForm({ ...form, discountType: v })} />
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}><Field label="Value" value={form.discountValue} onChangeText={(v) => setForm({ ...form, discountValue: v })} keyboardType="number-pad" /></View>
            <View style={adminStyles.halfCol}><Field label="Min Spend (₹)" value={form.minimumBookingAmount} onChangeText={(v) => setForm({ ...form, minimumBookingAmount: v })} keyboardType="number-pad" /></View>
          </View>
          <SelectChips
            label="Condition Category"
            options={[
              { value: 'NONE', label: 'Any Booking' },
              { value: 'FIRST_BOOKING', label: 'First Booking Only' },
              { value: 'LIMITED_USES', label: 'Limit Per Guest' },
            ]}
            value={form.conditionType || 'NONE'}
            onChange={(v) => setForm({ ...form, conditionType: v, perUserLimit: v === 'FIRST_BOOKING' ? '1' : form.perUserLimit })}
          />
          <Field
            label="Max Applications Per Guest (Optional)"
            value={form.conditionType === 'FIRST_BOOKING' ? '1' : form.perUserLimit}
            onChangeText={(v) => setForm({ ...form, perUserLimit: v })}
            keyboardType="number-pad"
            placeholder="Blank = unlimited"
            editable={form.conditionType !== 'FIRST_BOOKING'}
          />
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}><Field label="Valid From" value={form.validFrom} onChangeText={(v) => setForm({ ...form, validFrom: v })} /></View>
            <View style={adminStyles.halfCol}><Field label="Valid Until" value={form.validUntil} onChangeText={(v) => setForm({ ...form, validUntil: v })} /></View>
          </View>
        </FormModal>
      </>
    );
  }

  if (moduleId === 'guests') {
    const guests = data.guests || [];
    const filtered = guests.filter((g) => !search.trim() || `${g.name || ''} ${g.phone || ''} ${g.email || ''}`.toLowerCase().includes(search.trim().toLowerCase()));
    return (
      <>
        <View style={adminStyles.headerActions}>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Field label="Search guests" value={search} onChangeText={setSearch} placeholder="Name, phone or email…" />
          </View>
          {canEdit && (
            <Pressable
              onPress={() => openForm('guest', { id: null, name: '', phone: '', email: '', isVIP: false, preferences: '' })}
              style={adminStyles.actionBtn}
            >
              <Text style={adminStyles.actionBtnText}>+ Add Guest</Text>
            </Pressable>
          )}
        </View>
        {!filtered.length && <Notice>No guests found.</Notice>}
        {filtered.map((g) => (
          <Card key={g._id}>
            <View style={adminStyles.rowBetween}>
              <Text style={adminStyles.cardTitle}>{g.name || 'Guest'}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {g.isVIP && <StatusChip label="VIP" tone="amber" />}
                <StatusChip label={g.status || 'ACTIVE'} tone={statusTone(g.status || 'ACTIVE')} />
              </View>
            </View>
            <Text style={adminStyles.cardSub}>{g.phone || ''} {g.email ? `· ${g.email}` : ''}</Text>
            {!!g.preferences && <Text style={adminStyles.metaText}>Notes: {g.preferences}</Text>}
            {canEdit && (
              <View style={adminStyles.wrapRow}>
                <Pressable
                  onPress={() => openForm('guest', { id: g._id, name: g.name || '', phone: g.phone || '', email: g.email || '', isVIP: Boolean(g.isVIP), preferences: g.preferences || '' })}
                  style={adminStyles.secondaryBtn}
                >
                  <Text style={adminStyles.secondaryBtnText}>Edit Guest</Text>
                </Pressable>
                <Pressable
                  onPress={() => runAction(() => helpers.updateGuest(g._id, { isVIP: !g.isVIP }))}
                  style={adminStyles.secondaryBtn}
                  disabled={mutating}
                >
                  <Text style={adminStyles.secondaryBtnText}>{g.isVIP ? 'Remove VIP' : 'Mark VIP'}</Text>
                </Pressable>
              </View>
            )}
          </Card>
        ))}

        <FormModal
          visible={modalState.activeModal === 'guest'}
          title={form.id ? 'Edit Guest Profile' : 'Add Guest'}
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.name?.trim() || !form.phone?.trim()) return;
            const body = { name: form.name.trim(), phone: form.phone.trim(), email: form.email?.trim() || null, isVIP: Boolean(form.isVIP), preferences: form.preferences || '' };
            return runAction(async () => {
              if (form.id) await helpers.updateGuest(form.id, body);
              else await helpers.createGuest(body);
              closeForm();
            });
          }}
        >
          <Field label="Guest Name *" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
          <Field label="Phone Number *" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} keyboardType="phone-pad" />
          <Field label="Email" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} autoCapitalize="none" />
          <Field label="Preferences" value={form.preferences} onChangeText={(v) => setForm({ ...form, preferences: v })} />
          <View style={[adminStyles.rowBetween, { marginBottom: 10 }]}>
            <Text style={adminStyles.metaText}>VIP Guest Circle</Text>
            <Switch value={Boolean(form.isVIP)} onValueChange={(v) => setForm({ ...form, isVIP: v })} trackColor={{ true: colors.wine, false: colors.line }} />
          </View>
        </FormModal>
      </>
    );
  }

  if (moduleId === 'payments') {
    const payments = data.payments || [];
    const invoices = data.invoices || [];
    const bookings = data.bookings || [];
    const parentPaymentIds = new Set(
      payments.filter((p) => String(p.paymentType || '').toUpperCase() !== 'REFUND').map((p) => String(p._id))
    );
    const visiblePayments = payments.filter((p) => {
      if (String(p.paymentType || '').toUpperCase() === 'REFUND' && p.parentPaymentId && parentPaymentIds.has(String(p.parentPaymentId))) {
        return false;
      }
      if (String(p.status || '').toUpperCase() === 'CANCELLED') {
        return false;
      }
      return true;
    });
    const pendingBookings = bookings.filter((b) => {
      const st = String(b.bookingStatus || '').toUpperCase();
      if (st === 'CANCELLED') return false;
      const due = Number(
        b.folioSummary?.balanceDue ??
          Math.max(0, Number(b.totalAmount || 0) - Number(b.folioSummary?.totalPaid || 0))
      );
      return due > 0.01;
    });
    const tab = filter === 'INVOICES' ? 'INVOICES' : filter === 'PENDING' ? 'PENDING' : 'PAYMENTS';
    return (
      <>
        <View style={adminStyles.segmentRow}>
          <Pressable onPress={() => setFilter('PAYMENTS')} style={[adminStyles.segmentPill, tab === 'PAYMENTS' && adminStyles.segmentPillActive]}>
            <Text style={[adminStyles.segmentText, tab === 'PAYMENTS' && adminStyles.segmentTextActive]}>Payments ({visiblePayments.length})</Text>
          </Pressable>
          <Pressable onPress={() => setFilter('PENDING')} style={[adminStyles.segmentPill, tab === 'PENDING' && adminStyles.segmentPillActive]}>
            <Text style={[adminStyles.segmentText, tab === 'PENDING' && adminStyles.segmentTextActive]}>Pending ({pendingBookings.length})</Text>
          </Pressable>
          <Pressable onPress={() => setFilter('INVOICES')} style={[adminStyles.segmentPill, tab === 'INVOICES' && adminStyles.segmentPillActive]}>
            <Text style={[adminStyles.segmentText, tab === 'INVOICES' && adminStyles.segmentTextActive]}>Invoices ({invoices.length})</Text>
          </Pressable>
        </View>
        {canEdit && bookings.length > 0 && (
          <View style={adminStyles.headerActions}>
            <Text style={adminStyles.cardSub}>Record desk collections or generate invoices</Text>
            <Pressable
              onPress={() => {
                const target = pendingBookings[0] || bookings[0];
                const targetDue = target
                  ? Number(
                      Number(
                        target.folioSummary?.balanceDue ??
                          Math.max(0, Number(target.totalAmount || 0) - Number(target.folioSummary?.totalPaid || 0))
                      ).toFixed(2)
                    )
                  : 0;
                openForm('payment', { bookingId: target?._id || '', amount: targetDue > 0 ? String(targetDue) : '', method: 'CASH', notes: 'Desk payment' });
              }}
              style={adminStyles.actionBtn}
            >
              <Text style={adminStyles.actionBtnText}>+ Record Payment</Text>
            </Pressable>
          </View>
        )}
        {tab === 'PAYMENTS' && (!visiblePayments.length ? <Notice>No payments recorded yet.</Notice> : visiblePayments.map((p) => {
          const pBookingId = typeof p.bookingId === 'object' ? p.bookingId?._id : p.bookingId;
          const b = typeof p.bookingId === 'object' ? p.bookingId : bookings.find((entry) => String(entry._id) === String(pBookingId));
          const bTotal = Number(b?.totalAmount || 0);
          const bTax = Number(b?.taxAmount || 0);
          const isRefEntry = String(p.paymentType || '').toUpperCase() === 'REFUND';
          const gstShare = !isRefEntry && bTotal > 0 && bTax > 0 ? Number(((Math.min(Number(p.amount || 0), bTotal) / bTotal) * bTax).toFixed(2)) : 0;
          const pStatus = String(p.status || 'PAID').toUpperCase();
          return (
            <Card key={p._id}>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>{money(p.amount)}</Text>
                <StatusChip label={p.status || 'PAID'} tone={statusTone(p.status || 'PAID')} />
              </View>
              <Text style={adminStyles.cardSub}>
                {b?.bookingNumber || 'Booking'}{b?.guestId?.name ? ` · ${b.guestId.name}` : ''} · {p.method || 'CASH'} · GST {money(gstShare)}{p.notes ? ` · ${p.notes}` : ''}
              </Text>
              {canEdit && (
                <View style={adminStyles.wrapRow}>
                  {(pStatus === 'SUCCESS' || pStatus === 'PARTIALLY_REFUNDED') && (
                    <Pressable
                      onPress={() => openForm('refund', { paymentId: p._id, amount: String(Math.max(0, Number(p.amount || 0) - Number(p.refundedAmount || 0))), reason: 'Refunded by Hotel Admin', bookingNumber: b?.bookingNumber || '' })}
                      style={adminStyles.dangerBtn}
                      disabled={mutating}
                    >
                      <Text style={adminStyles.dangerBtnText}>Refund</Text>
                    </Pressable>
                  )}
                  {pStatus === 'REFUNDED' && (
                    <Pressable
                      onPress={() => openForm('cancelRefund', { paymentId: p._id, reason: 'Refund cancelled by Hotel Admin', bookingNumber: b?.bookingNumber || '', amount: String(p.amount || 0) })}
                      style={adminStyles.secondaryBtn}
                      disabled={mutating}
                    >
                      <Text style={adminStyles.secondaryBtnText}>Cancel Refund</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </Card>
          );
        }))}
        {tab === 'PENDING' && (
          <>
            {!pendingBookings.length && <Notice>No pending reservation or Room Service dues.</Notice>}
            {pendingBookings.map((b) => {
              const due = Number(
                b.folioSummary?.balanceDue ??
                  Math.max(0, Number(b.totalAmount || 0) - Number(b.folioSummary?.totalPaid || 0))
              );
              const extras = Number(b.folioSummary?.extrasTotal || 0);
              const finalBill = Number(b.folioSummary?.totalCharges ?? b.totalAmount ?? 0);
              const paid = Number(b.folioSummary?.totalPaid || 0);
              return (
                <Card key={b._id}>
                  <View style={adminStyles.rowBetween}>
                    <Text style={adminStyles.cardTitle}>{shortTicket(b.bookingNumber, b._id)} · Due {money(due)}</Text>
                    <StatusChip label={b.paymentStatus || 'UNPAID'} tone={statusTone(b.paymentStatus || 'UNPAID')} />
                  </View>
                  <Text style={adminStyles.cardSub}>
                    {b.guestId?.name || 'Guest'} · Room Stay {money(b.totalAmount)}
                    {extras > 0 ? ` + Service ${money(extras)}` : ''}
                  </Text>
                  <Text style={adminStyles.cardSub}>
                    Final Bill {money(finalBill)} · Paid {money(paid)}
                  </Text>
                  {canEdit && (
                    <View style={adminStyles.wrapRow}>
                      <Pressable
                        onPress={() => openForm('payment', { bookingId: b._id, amount: String(Number(due.toFixed(2))), method: 'CASH', notes: 'Room Service & Final Folio Settlement' })}
                        style={adminStyles.actionBtn}
                      >
                        <Text style={adminStyles.actionBtnText}>+ Collect Due</Text>
                      </Pressable>
                    </View>
                  )}
                </Card>
              );
            })}
          </>
        )}
        {tab === 'INVOICES' && (
          <>
            {!invoices.length && <Notice>No GST invoices generated yet.</Notice>}
            {invoices.map((inv) => (
              <Card key={inv._id}>
                <View style={adminStyles.rowBetween}>
                  <Text style={adminStyles.cardTitle}>{inv.invoiceNumber || 'GST Invoice'}</Text>
                  <StatusChip label={inv.status || 'ISSUED'} tone={statusTone(inv.status || 'ISSUED')} />
                </View>
                <Text style={adminStyles.cardPrice}>{money(inv.grandTotal || inv.totalAmount)}</Text>
                <Text style={adminStyles.cardSub}>{inv.booking?.bookingNumber || refObj(inv.bookingId)?.bookingNumber || ''} · {formatShortDate(inv.issuedAt || inv.createdAt)}</Text>
              </Card>
            ))}
          </>
        )}

        <FormModal
          visible={modalState.activeModal === 'payment'}
          title="Record Desk Payment"
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.bookingId || !Number(form.amount)) return;
            return runAction(async () => {
              await helpers.createPayment({
                bookingId: form.bookingId,
                amount: Number(form.amount),
                method: form.method,
                paymentType: 'PARTIAL',
                notes: form.notes || 'Desk collection',
              });
              closeForm();
            });
          }}
        >
          <SelectChips label="Booking *" options={bookings.slice(0, 8)} value={form.bookingId} onChange={(v) => setForm({ ...form, bookingId: v })} getValue={(b) => b._id} getLabel={(b) => `${b.bookingNumber} (${money(b.totalAmount)})`} />
          <Field label="Amount (₹) *" value={form.amount} onChangeText={(v) => setForm({ ...form, amount: v })} keyboardType="decimal-pad" />
          <SelectChips label="Method" options={['CASH', 'CREDIT_CARD', 'DEBIT_CARD', 'UPI', 'PAY_AT_HOTEL']} value={form.method} onChange={(v) => setForm({ ...form, method: v })} />
          <Field label="Notes" value={form.notes} onChangeText={(v) => setForm({ ...form, notes: v })} />
        </FormModal>
        <FormModal
          visible={modalState.activeModal === 'refund'}
          title={`Confirm Refund${form.bookingNumber ? ` (${form.bookingNumber})` : ''}`}
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.paymentId) return;
            return runAction(async () => {
              await helpers.refundPayment(form.paymentId, {
                ...(Number(form.amount) > 0 ? { amount: Number(form.amount) } : {}),
                reason: form.reason || 'Refunded by Hotel Admin',
              });
              closeForm();
            }, 'Refund processed & guest notified.');
          }}
        >
          <Field label="Amount (₹)" value={form.amount} onChangeText={(v) => setForm({ ...form, amount: v })} keyboardType="number-pad" />
          <Field label="Reason" value={form.reason} onChangeText={(v) => setForm({ ...form, reason: v })} />
        </FormModal>
        <FormModal
          visible={modalState.activeModal === 'cancelRefund'}
          title={`Cancel Refund${form.bookingNumber ? ` (${form.bookingNumber})` : ''}`}
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.paymentId) return;
            return runAction(async () => {
              await helpers.cancelRefund(form.paymentId, {
                reason: form.reason || 'Refund cancelled by Hotel Admin',
              });
              closeForm();
            }, 'Refund cancelled & payment restored.');
          }}
        >
          <Notice>Restores {money(form.amount)} payment to Paid and notifies the customer.</Notice>
          <Field label="Cancellation Note" value={form.reason} onChangeText={(v) => setForm({ ...form, reason: v })} />
        </FormModal>
      </>
    );
  }

  if (moduleId === 'folios') {
    const folios = data.folios || [];
    return (
      <>
        {!folios.length && <Notice>No guest folios found.</Notice>}
        {folios.map((f) => {
          const bObj = f.booking || refObj(f.bookingId) || {};
          const gObj = f.guest || refObj(f.guestId) || bObj.guest || {};
          return (
          <Card key={f._id}>
            <View style={adminStyles.rowBetween}>
              <Text style={adminStyles.cardTitle}>{f.folioNumber || bObj.bookingNumber || 'Guest Folio'}</Text>
              <StatusChip label={f.status || 'OPEN'} tone={statusTone(f.status || 'OPEN')} />
            </View>
            <Text style={adminStyles.cardSub}>
              {gObj.name || 'Guest'} · Total {money(f.totalCharges)} · Paid {money(f.totalPayments)}
            </Text>
            <Text style={adminStyles.cardPrice}>Balance {money(f.balanceDue ?? Math.max(0, Number(f.totalCharges || 0) - Number(f.totalPayments || 0)))}</Text>
            {canEdit && String(f.status || '').toUpperCase() !== 'SETTLED' && (
              <View style={adminStyles.wrapRow}>
                <Pressable onPress={() => openForm('folioCharge', { folioId: f._id, description: '', amount: '' })} style={adminStyles.secondaryBtn}>
                  <Text style={adminStyles.secondaryBtnText}>+ Add Charge</Text>
                </Pressable>
              </View>
            )}
          </Card>
        );})}

        <FormModal
          visible={modalState.activeModal === 'folioCharge'}
          title="Post Charge to Folio"
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.folioId || !form.description?.trim() || !Number(form.amount)) return;
            return runAction(async () => {
              await helpers.addFolioCharge(form.folioId, { description: form.description.trim(), amount: Number(form.amount), category: 'SERVICE' });
              closeForm();
            });
          }}
        >
          <Field label="Charge Description *" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="e.g. Late Checkout Fee / Minibar" />
          <Field label="Amount (₹) *" value={form.amount} onChangeText={(v) => setForm({ ...form, amount: v })} keyboardType="decimal-pad" />
        </FormModal>
      </>
    );
  }

  if (moduleId === 'restaurant') {
    return (
      <AdminRestaurantPanel
        data={data}
        runAction={runAction}
        mutating={mutating}
        canEdit={canEdit}
      />
    );
  }

  if (moduleId === 'services') {
    const services = data.services || [];
    const orders = data.orders || [];
    const bookings = data.bookings || [];
    const isRestaurant = false;

    return (
      <>
        {isRestaurant && (
          <>
            <View style={adminStyles.headerActions}>
              <Text style={adminStyles.cardSub}>{tableReservations.length} dining table reservation(s)</Text>
            </View>
            {!tableReservations.length && <Notice>No dining table reservations yet.</Notice>}
            {tableReservations.map((r) => {
              const st = String(r.status || 'PENDING').toUpperCase();
              return (
                <Card key={r._id}>
                  <View style={adminStyles.rowBetween}>
                    <Text style={adminStyles.cardTitle}>{r.venueTitle}</Text>
                    <StatusChip label={st} tone={st === 'APPROVED' ? 'green' : st === 'CANCELLED' ? 'red' : 'brass'} />
                  </View>
                  <Text style={adminStyles.cardSub}>
                    {r.reservationNumber} · {r.guestName} ({r.guestPhone})
                  </Text>
                  <Text style={adminStyles.cardSub}>
                    {r.reservationDate} · {r.timeSlot} · {r.partySize} Guest(s) · {r.seatingPreference}
                  </Text>
                  {!!r.specialRequests && <Text style={adminStyles.cardSub}>Note: {r.specialRequests}</Text>}
                  {canEdit && st !== 'CANCELLED' && (
                    <View style={adminStyles.wrapRow}>
                      {st !== 'APPROVED' && (
                        <Pressable
                          onPress={() => runAction(() => helpers.updateTableReservationStatus(r._id, 'APPROVED'), 'Table approved & guest notified.')}
                          style={adminStyles.actionBtn}
                          disabled={mutating}
                        >
                          <Text style={adminStyles.actionBtnText}>Approve Table</Text>
                        </Pressable>
                      )}
                      <Pressable
                        onPress={() => runAction(() => helpers.updateTableReservationStatus(r._id, 'CANCELLED'), 'Table cancelled & guest notified.')}
                        style={adminStyles.dangerBtn}
                        disabled={mutating}
                      >
                        <Text style={adminStyles.dangerBtnText}>Cancel</Text>
                      </Pressable>
                    </View>
                  )}
                </Card>
              );
            })}

            <View style={[adminStyles.headerActions, { marginTop: 12 }]}>
              <Text style={adminStyles.cardSub}>{orders.length} active dining / service order(s)</Text>
              {canEdit && bookings.length > 0 && services.length > 0 && (
                <Pressable
                  onPress={() => openForm('order', { bookingId: bookings[0]?._id || '', serviceId: services[0]?._id || '', quantity: '1', notes: '' })}
                  style={adminStyles.actionBtn}
                >
                  <Text style={adminStyles.actionBtnText}>+ New Order</Text>
                </Pressable>
              )}
            </View>
            {!orders.length && <Notice>No dining or room-service orders placed yet.</Notice>}
            {orders.map((o) => {
              const st = String(o.status || 'PENDING').toUpperCase();
              return (
                <Card key={o._id}>
                  <View style={adminStyles.rowBetween}>
                    <Text style={adminStyles.cardTitle}>{o.service?.name || refObj(o.serviceId)?.name || 'Service Order'}</Text>
                    <StatusChip label={st.replaceAll('_', ' ')} tone={statusTone(st)} />
                  </View>
                  <Text style={adminStyles.cardSub}>
                    {o.booking?.bookingNumber || refObj(o.bookingId)?.bookingNumber || 'Booking'} · Qty {o.quantity || 1} · {money(o.totalAmount || o.amount)}
                  </Text>
                  {canEdit && !['DELIVERED', 'COMPLETED', 'CANCELLED'].includes(st) && (
                    <View style={adminStyles.wrapRow}>
                      {st === 'PENDING' && (
                        <Pressable onPress={() => runAction(() => helpers.updateServiceOrderStatus(o._id, 'PREPARING'))} style={adminStyles.secondaryBtn} disabled={mutating}>
                          <Text style={adminStyles.secondaryBtnText}>Preparing</Text>
                        </Pressable>
                      )}
                      <Pressable onPress={() => runAction(() => helpers.updateServiceOrderStatus(o._id, 'DELIVERED'))} style={adminStyles.actionBtn} disabled={mutating}>
                        <Text style={adminStyles.actionBtnText}>Mark Delivered</Text>
                      </Pressable>
                    </View>
                  )}
                </Card>
              );
            })}
          </>
        )}

        {!isRestaurant && (
          <>
            {canEdit && (
              <View style={adminStyles.headerActions}>
                <Text style={adminStyles.cardSub}>{services.length} hotel service(s)</Text>
                <Pressable
                  onPress={() => openForm('service', { id: null, name: '', chargeType: 'SERVICE', price: '1500', description: '' })}
                  style={adminStyles.actionBtn}
                >
                  <Text style={adminStyles.actionBtnText}>+ Add Service</Text>
                </Pressable>
              </View>
            )}
            {!services.length && <Notice>No services or spa packages listed yet.</Notice>}
            {services.map((s) => (
              <Card key={s._id}>
                <View style={adminStyles.rowBetween}>
                  <Text style={adminStyles.cardTitle}>{s.name}</Text>
                  <StatusChip label={s.chargeType || 'SERVICE'} tone="wine" />
                </View>
                <Text style={adminStyles.cardPrice}>{money(s.price)}</Text>
                {!!s.description && <Text style={adminStyles.cardSub}>{s.description}</Text>}
                {canEdit && (
                  <View style={adminStyles.wrapRow}>
                    <Pressable onPress={() => openForm('service', { id: s._id, name: s.name || '', chargeType: s.chargeType || 'SERVICE', price: String(s.price || ''), description: s.description || '' })} style={adminStyles.secondaryBtn}>
                      <Text style={adminStyles.secondaryBtnText}>Edit</Text>
                    </Pressable>
                    <Pressable onPress={() => runAction(() => helpers.deleteService(s._id))} style={adminStyles.dangerBtn} disabled={mutating}>
                      <Text style={adminStyles.dangerBtnText}>Delete</Text>
                    </Pressable>
                  </View>
                )}
              </Card>
            ))}
          </>
        )}

        <FormModal
          visible={modalState.activeModal === 'service'}
          title={form.id ? 'Edit Hotel Service' : 'Add Hotel Service'}
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.name?.trim()) return;
            const body = { name: form.name.trim(), chargeType: form.chargeType, price: Number(form.price || 0), description: form.description || '', status: 'ACTIVE' };
            return runAction(async () => {
              if (form.id) await helpers.updateService(form.id, body);
              else await helpers.createService(body);
              closeForm();
            });
          }}
        >
          <Field label="Service Name *" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
          <SelectChips label="Type" options={['SERVICE', 'LAUNDRY', 'DINING']} value={form.chargeType} onChange={(v) => setForm({ ...form, chargeType: v })} />
          <Field label="Price (₹)" value={form.price} onChangeText={(v) => setForm({ ...form, price: v })} keyboardType="number-pad" />
          <Field label="Description" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} multiline />
        </FormModal>

        <FormModal
          visible={modalState.activeModal === 'order'}
          title="Place Dining / Room Service Order"
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.bookingId || !form.serviceId) return;
            return runAction(async () => {
              await helpers.createServiceOrder({ bookingId: form.bookingId, serviceId: form.serviceId, quantity: Number(form.quantity || 1), notes: form.notes || '' });
              closeForm();
            });
          }}
        >
          <SelectChips label="Booking *" options={bookings.slice(0, 6)} value={form.bookingId} onChange={(v) => setForm({ ...form, bookingId: v })} getValue={(b) => b._id} getLabel={(b) => b.bookingNumber || 'Booking'} />
          <SelectChips label="Item / Service *" options={services} value={form.serviceId} onChange={(v) => setForm({ ...form, serviceId: v })} getValue={(s) => s._id} getLabel={(s) => `${s.name} (${money(s.price)})`} />
          <Field label="Quantity" value={form.quantity} onChangeText={(v) => setForm({ ...form, quantity: v })} keyboardType="number-pad" />
          <Field label="Special Notes" value={form.notes} onChangeText={(v) => setForm({ ...form, notes: v })} />
        </FormModal>
      </>
    );
  }

  return null;
}
