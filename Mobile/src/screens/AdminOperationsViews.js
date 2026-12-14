import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { CalendarDays, Check, Lock, Plus, Unlock } from 'lucide-react-native';
import { colors } from '../theme';
import { Button, Card, DateField, Field, Notice } from '../components/ui';
import {
  addDays,
  adminStyles,
  formatShortDate,
  FormModal,
  money,
  refId,
  refObj,
  SelectChips,
  shortTicket,
  StatusChip,
  toIsoDate,
} from './adminShared';

function getRoomIdList(booking) {
  if (Array.isArray(booking?.assignedRoomIds) && booking.assignedRoomIds.length) {
    return booking.assignedRoomIds.map(String);
  }
  if (Array.isArray(booking?.assignedRooms)) {
    return booking.assignedRooms.map((r) => String(r._id || r.roomId || r.room || r));
  }
  if (Array.isArray(booking?.bookingRooms)) {
    return booking.bookingRooms.map((br) => String(br.room?._id || br.roomId || br.room || '')).filter(Boolean);
  }
  return [];
}

function getRoomNumbersText(booking) {
  if (Array.isArray(booking?.roomNumbers) && booking.roomNumbers.length) {
    return booking.roomNumbers.join(', ');
  }
  if (Array.isArray(booking?.assignedRooms) && booking.assignedRooms.length) {
    return booking.assignedRooms.map((r) => r.roomNumber || r).filter(Boolean).join(', ');
  }
  return '';
}

function statusTone(status) {
  const s = String(status || '').toUpperCase();
  if (['CONFIRMED', 'COMPLETED', 'RESOLVED', 'AVAILABLE', 'ACTIVE', 'PAID'].includes(s)) return 'green';
  if (['CHECKED_IN', 'IN_PROGRESS', 'RESERVED', 'PARTIAL'].includes(s)) return 'wine';
  if (['PENDING', 'CLEANING', 'UNPAID'].includes(s)) return 'amber';
  if (['CANCELLED', 'OUT_OF_SERVICE', 'MAINTENANCE', 'FAILED', 'INACTIVE'].includes(s)) return 'red';
  return 'neutral';
}

export function AdminOperationsView({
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

  if (moduleId === 'frontdesk') {
    const tab = filter === 'DEPARTURES' ? 'DEPARTURES' : 'ARRIVALS';
    const list = tab === 'DEPARTURES' ? (data.departures || []) : (data.arrivals || []);
    return (
      <>
        <View style={adminStyles.segmentRow}>
          <Pressable onPress={() => setFilter('ARRIVALS')} style={[adminStyles.segmentPill, tab === 'ARRIVALS' && adminStyles.segmentPillActive]}>
            <Text style={[adminStyles.segmentText, tab === 'ARRIVALS' && adminStyles.segmentTextActive]}>
              Arrivals ({(data.arrivals || []).length})
            </Text>
          </Pressable>
          <Pressable onPress={() => setFilter('DEPARTURES')} style={[adminStyles.segmentPill, tab === 'DEPARTURES' && adminStyles.segmentPillActive]}>
            <Text style={[adminStyles.segmentText, tab === 'DEPARTURES' && adminStyles.segmentTextActive]}>
              Departures ({(data.departures || []).length})
            </Text>
          </Pressable>
        </View>
        {!list.length && <Notice>No {tab.toLowerCase()} scheduled right now.</Notice>}
        {list.map((b) => {
          const roomNums = getRoomNumbersText(b);
          const guest = b.guest || refObj(b.guestId) || {};
          const canCheckIn = tab === 'ARRIVALS' && String(b.bookingStatus || '').toUpperCase() !== 'CHECKED_IN';
          const canCheckOut = tab === 'DEPARTURES' && String(b.bookingStatus || '').toUpperCase() === 'CHECKED_IN';
          return (
            <Card key={b._id}>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>{b.bookingNumber || 'Booking'}</Text>
                <StatusChip label={String(b.bookingStatus || '').replaceAll('_', ' ')} tone={statusTone(b.bookingStatus)} />
              </View>
              <Text style={adminStyles.cardSub}>
                {guest.name || 'Guest'} {guest.phone ? `· ${guest.phone}` : ''}
              </Text>
              <Text style={adminStyles.metaText}>
                {formatShortDate(b.checkIn)} → {formatShortDate(b.checkOut)} {roomNums ? `· Room ${roomNums}` : ''}
              </Text>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardPrice}>{money(b.totalAmount)}</Text>
                {canEdit && canCheckIn && (
                  <Pressable onPress={() => runAction(() => helpers.checkIn(b._id))} style={adminStyles.actionBtn} disabled={mutating}>
                    <Text style={adminStyles.actionBtnText}>Check In</Text>
                  </Pressable>
                )}
                {canEdit && canCheckOut && (
                  <Pressable onPress={() => runAction(() => helpers.checkOut(b._id))} style={adminStyles.actionBtn} disabled={mutating}>
                    <Text style={adminStyles.actionBtnText}>Check Out</Text>
                  </Pressable>
                )}
              </View>
            </Card>
          );
        })}
      </>
    );
  }

  if (moduleId === 'bookings') {
    const bookings = data.bookings || [];
    const categories = data.categories || [];
    const statuses = ['ALL', 'CONFIRMED', 'CHECKED_IN', 'PENDING', 'CHECKED_OUT', 'CANCELLED'];
    const filtered = bookings.filter((b) => {
      const s = String(b.bookingStatus || b.status || '').toUpperCase();
      if (filter && filter !== 'ALL' && s !== filter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const g = b.guest || refObj(b.guestId) || {};
        const hay = `${b.bookingNumber || ''} ${g.name || ''} ${g.phone || ''} ${getRoomNumbersText(b)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const bookingModalVisible = modalState.activeModal === 'booking';
    const openNewBooking = () => {
      openForm('booking', {
        guestName: '',
        guestPhone: '',
        guestEmail: '',
        checkIn: toIsoDate(new Date()),
        checkOut: addDays(toIsoDate(new Date()), 2),
        adults: '2',
        children: '0',
        categoryId: categories[0]?._id || '',
        numberOfRooms: '1',
        source: 'WALK_IN',
        specialRequests: '',
      });
    };

    const submitBooking = async () => {
      if (!form.guestName?.trim() || !form.guestPhone?.trim() || !form.categoryId) return;
      await runAction(async () => {
        await helpers.createBooking({
          checkIn: form.checkIn,
          checkOut: form.checkOut,
          adults: Number(form.adults || 1),
          children: Number(form.children || 0),
          categoryId: form.categoryId,
          numberOfRooms: Number(form.numberOfRooms || 1),
          source: form.source || 'WALK_IN',
          specialRequests: form.specialRequests || '',
          guest: {
            name: form.guestName.trim(),
            phone: form.guestPhone.trim(),
            email: form.guestEmail?.trim() || undefined,
          },
        });
        closeForm();
      });
    };

    return (
      <>
        <View style={adminStyles.headerActions}>
          <View style={{ flex: 1, minWidth: 180 }}>
            <Field label="Search bookings" value={search} onChangeText={setSearch} placeholder="Booking #, guest, room…" />
          </View>
          {canEdit && (
            <Pressable onPress={openNewBooking} style={adminStyles.actionBtn}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Plus size={14} color={colors.white} />
                <Text style={adminStyles.actionBtnText}>New Booking</Text>
              </View>
            </Pressable>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={adminStyles.filterRow}>
          {statuses.map((s) => {
            const active = (filter || 'ALL') === s;
            return (
              <Pressable key={s} onPress={() => setFilter(s)} style={[adminStyles.filterChip, active && adminStyles.filterChipActive]}>
                <Text style={[adminStyles.filterChipText, active && adminStyles.filterChipTextActive]}>
                  {s === 'ALL' ? `All (${bookings.length})` : s.replaceAll('_', ' ')}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {!filtered.length && <Notice>No reservations matched this filter.</Notice>}
        {filtered.map((b) => {
          const st = String(b.bookingStatus || b.status || '').toUpperCase();
          const roomNums = getRoomNumbersText(b);
          const guest = b.guest || refObj(b.guestId) || {};
          return (
            <Card key={b._id}>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>{shortTicket(b.bookingNumber, b._id)}</Text>
                <StatusChip label={st.replaceAll('_', ' ')} tone={statusTone(st)} />
              </View>
              <Text style={adminStyles.cardSub}>
                {guest.name || 'Guest'} {guest.phone ? `· ${guest.phone}` : ''}
              </Text>
              <Text style={adminStyles.metaText}>
                {formatShortDate(b.checkIn)} → {formatShortDate(b.checkOut)} · {b.numberOfRooms || 1} room(s)
                {roomNums ? ` · Room ${roomNums}` : ''}
              </Text>
              <View style={adminStyles.rowBetween}>
                <View>
                  <Text style={adminStyles.cardPrice}>
                    {money(b.folioSummary?.totalCharges ?? b.totalAmount)}
                  </Text>
                  {Number(b.folioSummary?.extrasTotal || 0) > 0 && (
                    <Text style={adminStyles.metaText}>
                      Incl. Service {money(b.folioSummary.extrasTotal)}
                    </Text>
                  )}
                  {Number(b.folioSummary?.balanceDue || 0) > 0.01 && (
                    <Text style={[adminStyles.metaText, { color: '#9A3412', fontWeight: '700' }]}>
                      Pending Due {money(b.folioSummary.balanceDue)}
                    </Text>
                  )}
                </View>
                <StatusChip label={b.paymentStatus || 'UNPAID'} tone={statusTone(b.paymentStatus)} />
              </View>
              {canEdit && (
                <View style={adminStyles.wrapRow}>
                  {st === 'PENDING' && (
                    <Pressable onPress={() => runAction(() => helpers.updateBookingStatus(b._id, 'CONFIRMED'))} style={adminStyles.secondaryBtn} disabled={mutating}>
                      <Text style={adminStyles.secondaryBtnText}>Confirm</Text>
                    </Pressable>
                  )}
                  {st === 'CONFIRMED' && (
                    <Pressable onPress={() => runAction(() => helpers.checkIn(b._id))} style={adminStyles.actionBtn} disabled={mutating}>
                      <Text style={adminStyles.actionBtnText}>Check In</Text>
                    </Pressable>
                  )}
                  {st === 'CHECKED_IN' && (
                    <Pressable onPress={() => runAction(() => helpers.checkOut(b._id))} style={adminStyles.actionBtn} disabled={mutating}>
                      <Text style={adminStyles.actionBtnText}>Check Out</Text>
                    </Pressable>
                  )}
                  {!['CANCELLED', 'CHECKED_OUT'].includes(st) && (
                    <Pressable onPress={() => runAction(() => helpers.cancelBooking(b._id, 'Cancelled by hotel staff'))} style={adminStyles.dangerBtn} disabled={mutating}>
                      <Text style={adminStyles.dangerBtnText}>Cancel</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </Card>
          );
        })}

        <FormModal visible={bookingModalVisible} title="New Walk-In / Phone Booking" onClose={closeForm} onSubmit={submitBooking} submitLabel="Create Booking" busy={mutating}>
          <Field label="Guest Name *" value={form.guestName} onChangeText={(v) => setForm({ ...form, guestName: v })} placeholder="Full name" />
          <Field label="Guest Phone *" value={form.guestPhone} onChangeText={(v) => setForm({ ...form, guestPhone: v })} placeholder="10-digit mobile" keyboardType="phone-pad" />
          <Field label="Guest Email" value={form.guestEmail} onChangeText={(v) => setForm({ ...form, guestEmail: v })} placeholder="Optional" autoCapitalize="none" />
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}>
              <DateField label="Check-in" value={form.checkIn} minDate={toIsoDate(new Date())} onChange={(v) => setForm({ ...form, checkIn: v, checkOut: form.checkOut <= v ? addDays(v, 1) : form.checkOut })} />
            </View>
            <View style={adminStyles.halfCol}>
              <DateField label="Check-out" value={form.checkOut} minDate={addDays(form.checkIn || toIsoDate(new Date()), 1)} onChange={(v) => setForm({ ...form, checkOut: v })} />
            </View>
          </View>
          <SelectChips
            label="Room Category *"
            options={categories}
            value={form.categoryId}
            onChange={(v) => setForm({ ...form, categoryId: v })}
            getValue={(c) => c._id}
            getLabel={(c) => `${c.name} (${money(c.basePrice)})`}
          />
          <View style={adminStyles.halfRow}>
            <View style={adminStyles.halfCol}>
              <Field label="Adults" value={form.adults} onChangeText={(v) => setForm({ ...form, adults: v })} keyboardType="number-pad" />
            </View>
            <View style={adminStyles.halfCol}>
              <Field label="Rooms" value={form.numberOfRooms} onChangeText={(v) => setForm({ ...form, numberOfRooms: v })} keyboardType="number-pad" />
            </View>
          </View>
          <SelectChips
            label="Booking Source"
            options={[{ value: 'WALK_IN', label: 'Walk-in' }, { value: 'PHONE', label: 'Phone' }]}
            value={form.source}
            onChange={(v) => setForm({ ...form, source: v })}
          />
          <Field label="Special Requests" value={form.specialRequests} onChangeText={(v) => setForm({ ...form, specialRequests: v })} placeholder="Optional notes" />
        </FormModal>
      </>
    );
  }

  if (moduleId === 'inventory') {
    const rooms = data.rooms || [];
    const bookings = (data.bookings || [])
      .filter((b) => !['CANCELLED', 'CHECKED_OUT', 'NO_SHOW'].includes(String(b.bookingStatus || '').toUpperCase()))
      .sort((a, b) => toIsoDate(a.checkIn).localeCompare(toIsoDate(b.checkIn)));
    const startDate = filter && /^\d{4}-\d{2}-\d{2}$/.test(filter) ? filter : toIsoDate(new Date());
    const todayIso = toIsoDate(new Date());
    const days = Array.from({ length: 10 }, (_, idx) => addDays(startDate, idx));
    const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const headerParts = (iso) => {
      const [y, m, d] = String(iso || '').split('-');
      return { dayMonth: `${Number(d || 1)} ${monthsShort[Math.max(0, Number(m || 1) - 1)] || m}`, year: y || '' };
    };

    const getCell = (room, dayIso) => {
      const booking = bookings.find((b) => {
        const bIds = getRoomIdList(b);
        const ci = toIsoDate(b.checkIn);
        const co = toIsoDate(b.checkOut);
        return bIds.includes(String(room._id)) && ci <= dayIso && co > dayIso;
      });
      if (booking) {
        const checkedIn = String(booking.bookingStatus || '').toUpperCase() === 'CHECKED_IN';
        return {
          label: checkedIn ? 'Occ.' : 'Res.',
          bg: checkedIn ? '#E0F2FE' : '#EEF2FF',
          fg: checkedIn ? '#0369A1' : '#4338CA',
        };
      }
      const st = String(room.status || '').toUpperCase();
      if (st === 'MAINTENANCE' || st === 'OUT_OF_SERVICE') {
        return { label: 'Maint.', bg: '#FEE2E2', fg: '#B91C1C' };
      }
      if (dayIso === todayIso && st === 'CLEANING') {
        return { label: 'Clean', bg: '#FEF3C7', fg: '#92400E' };
      }
      return { label: 'Avail', bg: '#ECFDF5', fg: '#047857' };
    };

    return (
      <>
        <Card>
          <View style={adminStyles.rowBetween}>
            <View style={{ flex: 1 }}>
              <DateField
                label="Matrix Start Date"
                value={startDate}
                onChange={(v) => setFilter(v)}
              />
            </View>
            <Pressable onPress={() => setFilter(todayIso)} style={[adminStyles.secondaryBtn, { marginTop: 8 }]}>
              <Text style={adminStyles.secondaryBtnText}>Today</Text>
            </Pressable>
          </View>
          <View style={[adminStyles.wrapRow, { marginTop: 4 }]}>
            <StatusChip label="Avail" tone="green" />
            <StatusChip label="Res. = Reserved" tone="wine" />
            <StatusChip label="Clean" tone="amber" />
            <StatusChip label="Maint. / Out" tone="red" />
          </View>
        </Card>

        {bookings.length > 0 && (
          <Card>
            <Text style={adminStyles.cardTitle}>Active &amp; Upcoming Room Bookings</Text>
            <Text style={adminStyles.cardSub}>Tap View Dates to jump the 10-day calendar to that booking window.</Text>
            <View style={{ gap: 8, marginTop: 10 }}>
              {bookings.map((b) => {
                const roomNums = getRoomNumbersText(b) || 'Assigned';
                const guest = b.guest || refObj(b.guestId) || {};
                return (
                  <View key={b._id} style={[adminStyles.rowBetween, { paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.line }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: colors.ink, fontSize: 13 }}>
                        Room {roomNums} · {guest.name || b.bookingNumber}
                      </Text>
                      <Text style={adminStyles.cardSub}>
                        {formatShortDate(b.checkIn)} {toIsoDate(b.checkIn).slice(0, 4)} → {formatShortDate(b.checkOut)} {toIsoDate(b.checkOut).slice(0, 4)} ({String(b.bookingStatus || '').replaceAll('_', ' ')})
                      </Text>
                    </View>
                    <Pressable onPress={() => setFilter(toIsoDate(b.checkIn))} style={adminStyles.secondaryBtn}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <CalendarDays size={13} color={colors.wine} />
                        <Text style={adminStyles.secondaryBtnText}>View Dates</Text>
                      </View>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </Card>
        )}

        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.line }}>
                <View style={adminStyles.matrixRoomCol}>
                  <Text style={{ fontWeight: '700', fontSize: 12, color: colors.ink }}>Room / Category</Text>
                </View>
                {days.map((d) => {
                  const hp = headerParts(d);
                  return (
                    <View key={d} style={adminStyles.matrixHeaderCell}>
                      <Text style={{ fontWeight: '700', fontSize: 11, color: colors.ink }}>{hp.dayMonth}</Text>
                      <Text style={{ fontSize: 9, color: colors.muted }}>{hp.year}</Text>
                    </View>
                  );
                })}
              </View>
              {rooms.map((r) => (
                <View key={r._id} style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.line }}>
                  <View style={adminStyles.matrixRoomCol}>
                    <Text style={{ fontWeight: '700', fontSize: 13, color: colors.ink }}>Room {r.roomNumber}</Text>
                    <Text style={{ fontSize: 10, color: colors.muted }} numberOfLines={1}>{r.category?.name || refObj(r.categoryId)?.name || 'Suite'}</Text>
                  </View>
                  {days.map((d) => {
                    const cell = getCell(r, d);
                    return (
                      <View key={`${r._id}-${d}`} style={[adminStyles.matrixCell, { backgroundColor: cell.bg }]}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: cell.fg }}>{cell.label}</Text>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        </Card>

        {canEdit && (
          <Card>
            <Text style={adminStyles.cardTitle}>Room Maintenance / Out of Service Block</Text>
            <Text style={adminStyles.cardSub}>Quickly block an available room for maintenance or restore it.</Text>
            <View style={{ gap: 8, marginTop: 10 }}>
              {rooms.map((r) => {
                const st = String(r.status || '').toUpperCase();
                const isBlocked = st === 'OUT_OF_SERVICE' || st === 'MAINTENANCE';
                const canToggle = isBlocked || st === 'AVAILABLE';
                return (
                  <View key={`blk-${r._id}`} style={[adminStyles.rowBetween, { paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.line }]}>
                    <Text style={{ fontWeight: '700', color: colors.ink }}>
                      Room {r.roomNumber} · {st.replaceAll('_', ' ')}
                    </Text>
                    {canToggle && (
                      <Pressable
                        onPress={() => runAction(() => helpers.updateRoomStatus(r._id, isBlocked ? 'AVAILABLE' : 'OUT_OF_SERVICE'))}
                        style={isBlocked ? adminStyles.secondaryBtn : adminStyles.dangerBtn}
                        disabled={mutating}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          {isBlocked ? <Unlock size={13} color={colors.wine} /> : <Lock size={13} color={colors.red} />}
                          <Text style={isBlocked ? adminStyles.secondaryBtnText : adminStyles.dangerBtnText}>
                            {isBlocked ? 'Restore Available' : 'Set Out of Service'}
                          </Text>
                        </View>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>
          </Card>
        )}
      </>
    );
  }

  if (moduleId === 'housekeeping') {
    const tasks = data.tasks || [];
    const rooms = data.rooms || [];
    const statuses = ['ALL', 'PENDING', 'IN_PROGRESS', 'COMPLETED'];
    const filtered = tasks.filter((t) => !filter || filter === 'ALL' || String(t.status).toUpperCase() === filter);

    return (
      <>
        <View style={adminStyles.headerActions}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={adminStyles.filterRow}>
            {statuses.map((s) => (
              <Pressable key={s} onPress={() => setFilter(s)} style={[adminStyles.filterChip, (filter || 'ALL') === s && adminStyles.filterChipActive]}>
                <Text style={[adminStyles.filterChipText, (filter || 'ALL') === s && adminStyles.filterChipTextActive]}>
                  {s === 'ALL' ? `All (${tasks.length})` : s.replaceAll('_', ' ')}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          {canEdit && (
            <Pressable
              onPress={() => openForm('hk', { roomId: rooms[0]?._id || '', taskType: 'Cleaning', description: '' })}
              style={adminStyles.actionBtn}
            >
              <Text style={adminStyles.actionBtnText}>+ Add Task</Text>
            </Pressable>
          )}
        </View>

        {!filtered.length && <Notice>No housekeeping tasks matched.</Notice>}
        {filtered.map((task) => {
          const st = String(task.status || '').toUpperCase();
          const roomObj = task.room || refObj(task.roomId);
          return (
            <Card key={task._id}>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>Room {roomObj?.roomNumber || task.roomNumber || 'Room'}</Text>
                <StatusChip label={st.replaceAll('_', ' ')} tone={statusTone(st)} />
              </View>
              <Text style={adminStyles.cardSub}>{task.taskType || 'Cleaning'} · {task.description || 'Standard service'}</Text>
              {canEdit && st !== 'COMPLETED' && (
                <View style={adminStyles.wrapRow}>
                  {st === 'PENDING' && (
                    <Pressable onPress={() => runAction(() => helpers.updateHousekeepingStatus(task._id, 'IN_PROGRESS'))} style={adminStyles.secondaryBtn} disabled={mutating}>
                      <Text style={adminStyles.secondaryBtnText}>Start Task</Text>
                    </Pressable>
                  )}
                  <Pressable onPress={() => runAction(() => helpers.updateHousekeepingStatus(task._id, 'COMPLETED'))} style={adminStyles.actionBtn} disabled={mutating}>
                    <Text style={adminStyles.actionBtnText}>Mark Clean &amp; Complete</Text>
                  </Pressable>
                </View>
              )}
            </Card>
          );
        })}

        <FormModal
          visible={modalState.activeModal === 'hk'}
          title="New Housekeeping Task"
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.roomId) return;
            return runAction(async () => {
              await helpers.createHousekeepingTask({ roomId: form.roomId, taskType: form.taskType, description: form.description });
              closeForm();
            });
          }}
        >
          <SelectChips label="Room" options={rooms} value={form.roomId} onChange={(v) => setForm({ ...form, roomId: v })} getValue={(r) => r._id} getLabel={(r) => `Room ${r.roomNumber}`} />
          <SelectChips label="Task Type" options={['Cleaning', 'Deep Clean', 'Turndown', 'Linen Change']} value={form.taskType} onChange={(v) => setForm({ ...form, taskType: v })} />
          <Field label="Notes" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="Optional instructions" />
        </FormModal>
      </>
    );
  }

  if (moduleId === 'maintenance') {
    const requests = data.requests || [];
    const rooms = data.rooms || [];
    const statuses = ['ALL', 'REPORTED', 'IN_PROGRESS', 'RESOLVED'];
    const filtered = requests.filter((r) => !filter || filter === 'ALL' || String(r.status).toUpperCase() === filter);

    return (
      <>
        <View style={adminStyles.headerActions}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={adminStyles.filterRow}>
            {statuses.map((s) => (
              <Pressable key={s} onPress={() => setFilter(s)} style={[adminStyles.filterChip, (filter || 'ALL') === s && adminStyles.filterChipActive]}>
                <Text style={[adminStyles.filterChipText, (filter || 'ALL') === s && adminStyles.filterChipTextActive]}>
                  {s === 'ALL' ? `All (${requests.length})` : s.replaceAll('_', ' ')}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          {canEdit && (
            <Pressable
              onPress={() => openForm('maint', { roomId: rooms[0]?._id || '', issue: '', description: '', priority: 'MEDIUM' })}
              style={adminStyles.actionBtn}
            >
              <Text style={adminStyles.actionBtnText}>+ Report Issue</Text>
            </Pressable>
          )}
        </View>

        {!filtered.length && <Notice>No maintenance tickets matched.</Notice>}
        {filtered.map((item) => {
          const st = String(item.status || '').toUpperCase();
          const roomObj = item.room || refObj(item.roomId);
          return (
            <Card key={item._id}>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>{item.issue || item.title || 'Maintenance'}</Text>
                <StatusChip label={st.replaceAll('_', ' ')} tone={statusTone(st)} />
              </View>
              <Text style={adminStyles.cardSub}>
                Room {roomObj?.roomNumber || 'Property'} · Priority {item.priority || 'MEDIUM'}
              </Text>
              {!!item.description && <Text style={adminStyles.metaText}>{item.description}</Text>}
              {canEdit && st !== 'RESOLVED' && (
                <View style={adminStyles.wrapRow}>
                  {st !== 'IN_PROGRESS' && (
                    <Pressable onPress={() => runAction(() => helpers.updateMaintenanceStatus(item._id, 'IN_PROGRESS'))} style={adminStyles.secondaryBtn} disabled={mutating}>
                      <Text style={adminStyles.secondaryBtnText}>In Progress</Text>
                    </Pressable>
                  )}
                  <Pressable onPress={() => runAction(() => helpers.updateMaintenanceStatus(item._id, 'RESOLVED'))} style={adminStyles.actionBtn} disabled={mutating}>
                    <Text style={adminStyles.actionBtnText}>Mark Resolved</Text>
                  </Pressable>
                </View>
              )}
            </Card>
          );
        })}

        <FormModal
          visible={modalState.activeModal === 'maint'}
          title="Report Maintenance Issue"
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.roomId || !form.issue?.trim()) return;
            return runAction(async () => {
              await helpers.createMaintenanceRequest({
                roomId: form.roomId,
                issue: form.issue.trim(),
                description: form.description,
                priority: form.priority,
                markRoomUnderMaintenance: true,
              });
              closeForm();
            });
          }}
        >
          <SelectChips label="Room" options={rooms} value={form.roomId} onChange={(v) => setForm({ ...form, roomId: v })} getValue={(r) => r._id} getLabel={(r) => `Room ${r.roomNumber}`} />
          <Field label="Issue *" value={form.issue} onChangeText={(v) => setForm({ ...form, issue: v })} placeholder="e.g. AC cooling weak" />
          <SelectChips label="Priority" options={['LOW', 'MEDIUM', 'HIGH', 'URGENT']} value={form.priority} onChange={(v) => setForm({ ...form, priority: v })} />
          <Field label="Description" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="Details for engineer" />
        </FormModal>
      </>
    );
  }

  if (moduleId === 'reports') {
    const kpis = data.kpis || {};
    const statusMap = data.bookingsByStatus || {};
    return (
      <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          {[
            ['Revenue Collected', money(kpis.revenueCollected)],
            ['Total Bookings', kpis.totalBookings ?? 0],
            ['Total Rooms', kpis.totalRooms ?? 0],
            ['Occupancy / Open Folios', kpis.openFolios ?? 0],
            ['Today Arrivals', kpis.todayArrivals ?? 0],
            ['Today Departures', kpis.todayDepartures ?? 0],
            ['Guest Directory', kpis.totalGuests ?? 0],
            ['Pending Housekeeping', kpis.pendingHousekeepingTasks ?? 0],
          ].map(([label, val]) => (
            <Card key={label} style={{ flexBasis: '48%', flexGrow: 1, marginBottom: 0 }}>
              <Text style={adminStyles.cardTitle}>{String(val)}</Text>
              <Text style={adminStyles.cardSub}>{label}</Text>
            </Card>
          ))}
        </View>
        <Card>
          <Text style={adminStyles.cardTitle}>Bookings by Status</Text>
          <View style={{ gap: 6, marginTop: 8 }}>
            {Object.entries(statusMap).map(([key, count]) => (
              <View key={key} style={adminStyles.rowBetween}>
                <Text style={adminStyles.metaText}>{key.replaceAll('_', ' ')}</Text>
                <StatusChip label={String(count)} tone={statusTone(key)} />
              </View>
            ))}
            {!Object.keys(statusMap).length && <Text style={adminStyles.cardSub}>No status counts reported yet.</Text>}
          </View>
        </Card>
      </>
    );
  }

  if (moduleId === 'staff') {
    const members = data.staff || [];
    const catalog = data.modules || [];
    const roles = (data.roles || []).filter((r) => !['SUPER_ADMIN', 'CUSTOMER', 'TENANT_OWNER'].includes(String(r.code || '').toUpperCase()));
    const tab = filter === 'PERMISSIONS' ? 'PERMISSIONS' : 'DIRECTORY';
    const selectedMemberId = form.permMemberId || members.find((m) => String((m.role || refObj(m.roleId) || {}).code || '').toUpperCase() !== 'TENANT_OWNER')?._id || members[0]?._id || '';
    const selectedMember = members.find((m) => m._id === selectedMemberId) || null;
    const selectedRole = selectedMember ? (selectedMember.role || refObj(selectedMember.roleId) || {}) : {};
    const isSelectedOwner = String(selectedRole.code || '').toUpperCase() === 'TENANT_OWNER';
    const activeSelection = Array.isArray(form.permSelection)
      ? form.permSelection
      : isSelectedOwner
      ? catalog.map((m) => m.key)
      : Array.isArray(selectedMember?.allowedModules)
      ? selectedMember.allowedModules
      : selectedMember?.defaultModules || ['dashboard'];

    const selectMemberForPermissions = (member) => {
      const mRole = member.role || refObj(member.roleId) || {};
      const mIsOwner = String(mRole.code || '').toUpperCase() === 'TENANT_OWNER';
      const initialMods = mIsOwner
        ? catalog.map((m) => m.key)
        : Array.isArray(member.allowedModules)
        ? member.allowedModules
        : member.defaultModules || ['dashboard'];
      setForm({ ...form, permMemberId: member._id, permSelection: initialMods });
      setFilter('PERMISSIONS');
    };

    const togglePermModule = (modKey) => {
      if (isSelectedOwner) return;
      const next = activeSelection.includes(modKey)
        ? activeSelection.filter((k) => k !== modKey)
        : [...activeSelection, modKey];
      setForm({ ...form, permMemberId: selectedMemberId, permSelection: next });
    };

    return (
      <>
        <View style={adminStyles.segmentRow}>
          <Pressable onPress={() => setFilter('DIRECTORY')} style={[adminStyles.segmentPill, tab === 'DIRECTORY' && adminStyles.segmentPillActive]}>
            <Text style={[adminStyles.segmentText, tab === 'DIRECTORY' && adminStyles.segmentTextActive]}>Directory ({members.length})</Text>
          </Pressable>
          <Pressable onPress={() => selectedMember ? selectMemberForPermissions(selectedMember) : setFilter('PERMISSIONS')} style={[adminStyles.segmentPill, tab === 'PERMISSIONS' && adminStyles.segmentPillActive]}>
            <Text style={[adminStyles.segmentText, tab === 'PERMISSIONS' && adminStyles.segmentTextActive]}>PERMISSIONS</Text>
          </Pressable>
        </View>

        {tab === 'DIRECTORY' && (
          <>
            {canEdit && (
              <View style={adminStyles.headerActions}>
                <Text style={adminStyles.cardSub}>{members.length} team member(s) in directory</Text>
                <Pressable
                  onPress={() => openForm('staff', { id: null, name: '', email: '', phone: '', password: '', roleId: roles[0]?._id || '' })}
                  style={adminStyles.actionBtn}
                >
                  <Text style={adminStyles.actionBtnText}>+ Onboard Staff</Text>
                </Pressable>
              </View>
            )}
            {!members.length && <Notice>No staff members returned.</Notice>}
            {members.map((member) => {
              const user = member.user || refObj(member.userId) || member;
              const role = member.role || refObj(member.roleId) || {};
              const st = String(member.status || member.membershipStatus || 'ACTIVE').toUpperCase();
              const isOwner = String(role.code || '').toUpperCase() === 'TENANT_OWNER';
              const modCount = isOwner
                ? catalog.length
                : Array.isArray(member.allowedModules)
                ? member.allowedModules.length
                : (member.defaultModules || []).length;
              return (
                <Card key={member._id}>
                  <View style={adminStyles.rowBetween}>
                    <Text style={adminStyles.cardTitle}>{user.name || 'Staff member'}</Text>
                    <StatusChip label={st} tone={statusTone(st)} />
                  </View>
                  <Text style={adminStyles.cardSub}>
                    {role.name || 'Role'} · {modCount} module(s) visible · {user.email || ''} {user.phone ? `· ${user.phone}` : ''}
                  </Text>
                  {canEdit && (
                    <View style={adminStyles.wrapRow}>
                      <Pressable
                        onPress={() => selectMemberForPermissions(member)}
                        style={adminStyles.secondaryBtn}
                        disabled={mutating}
                      >
                        <Text style={adminStyles.secondaryBtnText}>Permissions</Text>
                      </Pressable>
                      {!isOwner && (
                        <Pressable
                          onPress={() => runAction(() => helpers.updateStaffStatus(member._id, st === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'))}
                          style={adminStyles.secondaryBtn}
                          disabled={mutating}
                        >
                          <Text style={adminStyles.secondaryBtnText}>{st === 'ACTIVE' ? 'Suspend' : 'Activate'}</Text>
                        </Pressable>
                      )}
                    </View>
                  )}
                </Card>
              );
            })}
          </>
        )}

        {tab === 'PERMISSIONS' && (
          <>
            {!members.length ? (
              <Notice>No staff members found.</Notice>
            ) : (
              <>
                <SelectChips
                  label="Select Staff Member"
                  options={members}
                  value={selectedMemberId}
                  onChange={(id) => {
                    const found = members.find((m) => m._id === id);
                    if (found) selectMemberForPermissions(found);
                  }}
                  getValue={(m) => m._id}
                  getLabel={(m) => (m.user || refObj(m.userId) || {}).name || 'Staff'}
                />
                {selectedMember && (
                  <Card>
                    <View style={adminStyles.rowBetween}>
                      <Text style={adminStyles.cardTitle}>
                        {(selectedMember.user || refObj(selectedMember.userId) || {}).name || 'Member'}
                      </Text>
                      <StatusChip
                        label={isSelectedOwner ? 'All Modules (Owner)' : `${activeSelection.length} of ${catalog.length}`}
                        tone="wine"
                      />
                    </View>
                    <Text style={adminStyles.cardSub}>
                      {selectedRole.name || 'Role'} · Select which modules appear in Web & Mobile Admin for this member.
                    </Text>
                    {!isSelectedOwner && (
                      <View style={adminStyles.wrapRow}>
                        <Pressable
                          onPress={() => setForm({ ...form, permMemberId: selectedMemberId, permSelection: catalog.map((m) => m.key) })}
                          style={adminStyles.secondaryBtn}
                        >
                          <Text style={adminStyles.secondaryBtnText}>Select All</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setForm({ ...form, permMemberId: selectedMemberId, permSelection: ['dashboard'] })}
                          style={adminStyles.secondaryBtn}
                        >
                          <Text style={adminStyles.secondaryBtnText}>Dashboard Only</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => runAction(() => helpers.updateStaffModules(selectedMember._id, null), 'Reset to role default modules.')}
                          style={adminStyles.secondaryBtn}
                          disabled={mutating}
                        >
                          <Text style={adminStyles.secondaryBtnText}>Role Default</Text>
                        </Pressable>
                      </View>
                    )}
                  </Card>
                )}

                {catalog.map((mod) => {
                  const checked = isSelectedOwner || activeSelection.includes(mod.key);
                  return (
                    <Pressable
                      key={mod.key}
                      disabled={isSelectedOwner || !canEdit}
                      onPress={() => togglePermModule(mod.key)}
                    >
                      <Card style={checked ? { borderColor: colors.wine } : undefined}>
                        <View style={adminStyles.rowBetween}>
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={adminStyles.cardTitle}>{mod.label}</Text>
                            <Text style={adminStyles.cardSub}>{mod.group} · {mod.description}</Text>
                          </View>
                          <StatusChip label={checked ? 'Visible' : 'Hidden'} tone={checked ? 'green' : 'neutral'} />
                        </View>
                      </Card>
                    </Pressable>
                  );
                })}

                {canEdit && selectedMember && !isSelectedOwner && (
                  <View style={adminStyles.headerActions}>
                    <Text style={adminStyles.cardSub}>{activeSelection.length} module(s) selected</Text>
                    <Pressable
                      onPress={() =>
                        runAction(async () => {
                          await helpers.updateStaffModules(selectedMember._id, activeSelection);
                        }, 'Staff module permissions saved.')
                      }
                      style={adminStyles.actionBtn}
                      disabled={mutating}
                    >
                      <Text style={adminStyles.actionBtnText}>Save Permissions ({activeSelection.length})</Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}
          </>
        )}

        <FormModal
          visible={modalState.activeModal === 'staff'}
          title="Onboard Hotel Staff"
          onClose={closeForm}
          busy={mutating}
          onSubmit={() => {
            if (!form.name?.trim() || !form.email?.trim() || !form.roleId) return;
            return runAction(async () => {
              await helpers.createStaff({
                name: form.name.trim(),
                email: form.email.trim(),
                phone: form.phone?.trim() || null,
                roleId: form.roleId,
                branchIds: (data.branches || []).map((b) => b._id),
                password: form.password || 'StaffPass@123',
              });
              closeForm();
            });
          }}
        >
          <Field label="Full Name *" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
          <Field label="Work Email *" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} autoCapitalize="none" keyboardType="email-address" />
          <Field label="Mobile" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} keyboardType="phone-pad" />
          <Field label="Initial Password *" value={form.password} onChangeText={(v) => setForm({ ...form, password: v })} placeholder="Minimum 8 chars" />
          <SelectChips label="Assigned Role *" options={roles} value={form.roleId} onChange={(v) => setForm({ ...form, roleId: v })} getValue={(r) => r._id} getLabel={(r) => r.name} />
        </FormModal>
      </>
    );
  }

  if (moduleId === 'notifications') {
    const items = data.notifications || [];
    const unreadCount = items.filter((n) => !n.readAt && !n.isRead).length;
    return (
      <>
        {items.length > 0 && unreadCount > 0 && (
          <View style={adminStyles.headerActions}>
            <Text style={adminStyles.cardSub}>{unreadCount} unread notification(s)</Text>
            <Pressable onPress={() => runAction(() => helpers.markAllNotificationsRead())} style={adminStyles.secondaryBtn} disabled={mutating}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Check size={13} color={colors.wine} />
                <Text style={adminStyles.secondaryBtnText}>Mark All Read</Text>
              </View>
            </Pressable>
          </View>
        )}
        {!items.length && <Notice>No notifications yet.</Notice>}
        {items.map((n) => {
          const unread = !n.readAt && !n.isRead;
          return (
            <Card key={n._id} style={unread ? { borderColor: colors.wine } : undefined}>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>{n.title || n.type || 'Notification'}</Text>
                <StatusChip label={unread ? 'Unread' : 'Read'} tone={unread ? 'wine' : 'neutral'} />
              </View>
              <Text style={adminStyles.cardSub}>{n.message || ''}</Text>
              {unread && (
                <View style={adminStyles.wrapRow}>
                  <Pressable onPress={() => runAction(() => helpers.markNotificationRead(n._id))} style={adminStyles.secondaryBtn} disabled={mutating}>
                    <Text style={adminStyles.secondaryBtnText}>Mark Read</Text>
                  </Pressable>
                </View>
              )}
            </Card>
          );
        })}
      </>
    );
  }

  return null;
}
