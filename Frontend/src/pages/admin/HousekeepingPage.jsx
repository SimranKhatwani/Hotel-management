import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, CheckSquare, Wrench, PackageSearch } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';

export default function HousekeepingPage() {
  const { tenant, plan } = useOutletContext();
  const {
    state,
    hasPlanFeature,
    createHousekeepingTask,
    updateHousekeepingTask,
    saveMaintenanceRequest,
    saveLostAndFound,
  } = useHotelSaaS();

  const [tab, setTab] = useState('tasks');
  const [taskModal, setTaskModal] = useState(false);
  const [checklistTask, setChecklistTask] = useState(null);
  const [maintModal, setMaintModal] = useState(false);
  const [lfModal, setLfModal] = useState(false);

  const allowed = hasPlanFeature(tenant.id, 'housekeeping');
  const tenantRooms = state.rooms.filter((r) => r.tenantId === tenant.id && !r.archived);
  const hkStaff = state.employees.filter(
    (e) => e.tenantId === tenant.id && e.department === 'Housekeeping' && e.active
  );
  const tasks = state.housekeepingTasks.filter((t) => t.tenantId === tenant.id);
  const maintRequests = state.maintenanceRequests.filter((m) => m.tenantId === tenant.id);
  const lfItems = state.lostAndFound.filter((l) => l.tenantId === tenant.id);

  const [taskForm, setTaskForm] = useState({
    roomId: tenantRooms[0]?.id || '',
    taskType: 'Deep Cleaning',
    priority: 'Normal',
    assignedTo: hkStaff[0]?.name || '',
  });

  const [maintForm, setMaintForm] = useState({ roomNumber: '101', title: '', priority: 'Normal', status: 'Open', reportedBy: 'Front Desk' });
  const [lfForm, setLfForm] = useState({ item: '', location: '', foundBy: '', status: 'In Vault' });

  if (!allowed) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <h1 className="text-xl font-bold">Housekeeping Module Disabled</h1>
        <p className="text-sm text-slate-500">Upgrade your {plan?.name} plan in Super Admin to enable Housekeeping.</p>
      </div>
    );
  }

  const toggleChecklistItem = (idx) => {
    if (!checklistTask) return;
    const nextList = checklistTask.checklist.map((c, i) => (i === idx ? { ...c, done: !c.done } : c));
    updateHousekeepingTask(checklistTask.id, { checklist: nextList });
    setChecklistTask({ ...checklistTask, checklist: nextList });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Suite Readiness &amp; Care
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Housekeeping &amp; Maintenance
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Completing a room cleaning task automatically marks the room Available for check-in.
          </p>
        </div>

        <div className="flex gap-1 p-1 bg-white border border-[#E6E0D4] rounded-lg shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <button type="button" onClick={() => setTab('tasks')} className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${tab === 'tasks' ? 'bg-[#542B32] text-white' : 'text-[#57534E]'}`}>
            Cleaning Tasks ({tasks.length})
          </button>
          <button type="button" onClick={() => setTab('maintenance')} className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${tab === 'maintenance' ? 'bg-[#542B32] text-white' : 'text-[#57534E]'}`}>
            Maintenance ({maintRequests.length})
          </button>
          <button type="button" onClick={() => setTab('lost')} className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${tab === 'lost' ? 'bg-[#542B32] text-white' : 'text-[#57534E]'}`}>
            Lost &amp; Found ({lfItems.length})
          </button>
        </div>
      </div>

      {tab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setTaskModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" /> Create Cleaning Task
            </button>
          </div>

          <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
                  <tr>
                    <th className="text-left px-5 py-3.5 font-semibold">Room</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Task Type</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Priority</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Assigned Staff</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Status</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Inspection</th>
                    <th className="text-right px-5 py-3.5 font-semibold">Workflow Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE1]">
                  {tasks.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3 font-mono font-semibold">Room {t.roomNumber}</td>
                      <td className="px-5 py-3">{t.taskType}</td>
                      <td className="px-5 py-3 text-xs">{t.priority}</td>
                      <td className="px-5 py-3">
                        <select
                          value={t.assignedTo}
                          onChange={(e) =>
                            updateHousekeepingTask(t.id, {
                              assignedTo: e.target.value,
                              status: t.status === 'Pending' && e.target.value ? 'Assigned' : t.status,
                            })
                          }
                          className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                        >
                          <option value="">Unassigned</option>
                          {hkStaff.map((s) => (
                            <option key={s.id} value={s.name}>{s.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3"><StatusBadge status={t.status} /></td>
                      <td className="px-5 py-3 text-xs text-slate-600">{t.inspectionStatus}</td>
                      <td className="px-5 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setChecklistTask(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                        >
                          <CheckSquare className="w-3.5 h-3.5" /> Checklist
                        </button>
                        {t.status !== 'In Progress' && t.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => updateHousekeepingTask(t.id, { status: 'In Progress' })}
                            className="px-2.5 py-1 text-xs bg-sky-600 text-white rounded cursor-pointer"
                          >
                            Start
                          </button>
                        )}
                        {t.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => updateHousekeepingTask(t.id, { status: 'Completed' })}
                            className="px-2.5 py-1 text-xs bg-emerald-700 text-white rounded cursor-pointer"
                          >
                            Mark Ready
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'maintenance' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setMaintModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" /> Log Maintenance Issue
            </button>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="text-left px-5 py-3">Room</th>
                  <th className="text-left px-5 py-3">Issue</th>
                  <th className="text-left px-5 py-3">Priority</th>
                  <th className="text-left px-5 py-3">Reported By</th>
                  <th className="text-left px-5 py-3">Status</th>
                  <th className="text-right px-5 py-3">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {maintRequests.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3 font-mono font-semibold">Room {m.roomNumber}</td>
                    <td className="px-5 py-3">{m.title}</td>
                    <td className="px-5 py-3 text-xs">{m.priority}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{m.reportedBy}</td>
                    <td className="px-5 py-3"><StatusBadge status={m.status} /></td>
                    <td className="px-5 py-3 text-right">
                      <select
                        value={m.status}
                        onChange={(e) => saveMaintenanceRequest(tenant.id, { ...m, status: e.target.value })}
                        className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                      >
                        <option>Open</option>
                        <option>In Progress</option>
                        <option>Resolved</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'lost' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setLfModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              <PackageSearch className="w-3.5 h-3.5" /> Log Found Item
            </button>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="text-left px-5 py-3">Item</th>
                  <th className="text-left px-5 py-3">Location</th>
                  <th className="text-left px-5 py-3">Found By</th>
                  <th className="text-left px-5 py-3">Date</th>
                  <th className="text-left px-5 py-3">Status</th>
                  <th className="text-right px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lfItems.map((l) => (
                  <tr key={l.id}>
                    <td className="px-5 py-3 font-medium">{l.item}</td>
                    <td className="px-5 py-3 text-xs">{l.location}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{l.foundBy}</td>
                    <td className="px-5 py-3 text-xs tabular-nums">{l.date}</td>
                    <td className="px-5 py-3 text-xs font-semibold">{l.status}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          saveLostAndFound(tenant.id, {
                            ...l,
                            status: l.status === 'In Vault' ? 'Claimed' : 'In Vault',
                          })
                        }
                        className="px-3 py-1 text-xs border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                      >
                        Mark {l.status === 'In Vault' ? 'Claimed' : 'In Vault'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal open={taskModal} onClose={() => setTaskModal(false)} title="Create Cleaning Task">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createHousekeepingTask(tenant.id, {
              ...taskForm,
              status: taskForm.assignedTo ? 'Assigned' : 'Pending',
            });
            setTaskModal(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Room</label>
            <select value={taskForm.roomId} onChange={(e) => setTaskForm({ ...taskForm, roomId: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg">
              {tenantRooms.map((r) => (
                <option key={r.id} value={r.id}>Room {r.roomNumber} ({r.status})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Task Type</label>
              <select value={taskForm.taskType} onChange={(e) => setTaskForm({ ...taskForm, taskType: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg">
                <option>Deep Cleaning</option>
                <option>Occupied Refresh</option>
                <option>VIP Arrival Inspection</option>
                <option>Turndown Service</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg">
                <option>Normal</option>
                <option>High</option>
                <option>Low</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Assign Staff</label>
            <select value={taskForm.assignedTo} onChange={(e) => setTaskForm({ ...taskForm, assignedTo: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg">
              <option value="">Unassigned</option>
              {hkStaff.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTaskModal(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Create Task</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(checklistTask)} onClose={() => setChecklistTask(null)} title={`Room ${checklistTask?.roomNumber || ''} Checklist`}>
        {checklistTask && (
          <div className="space-y-4">
            <div className="space-y-2">
              {(checklistTask.checklist || []).map((item, idx) => (
                <label key={idx} className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 cursor-pointer">
                  <input type="checkbox" checked={item.done} onChange={() => toggleChecklistItem(idx)} />
                  <span className={`text-sm ${item.done ? 'line-through text-slate-400' : 'text-slate-800'}`}>{item.label}</span>
                </label>
              ))}
            </div>
            {checklistTask.status !== 'Completed' && (
              <button
                type="button"
                onClick={() => {
                  updateHousekeepingTask(checklistTask.id, { status: 'Completed' });
                  setChecklistTask(null);
                }}
                className="w-full py-2.5 bg-emerald-700 text-white text-sm font-medium rounded-lg cursor-pointer"
              >
                Complete Inspection &amp; Mark Room Available
              </button>
            )}
          </div>
        )}
      </Modal>

      <Modal open={maintModal} onClose={() => setMaintModal(false)} title="Log Maintenance Request">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMaintenanceRequest(tenant.id, maintForm);
            setMaintModal(false);
          }}
          className="space-y-4"
        >
          <input type="text" required placeholder="Room Number" value={maintForm.roomNumber} onChange={(e) => setMaintForm({ ...maintForm, roomNumber: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input type="text" required placeholder="Issue Description" value={maintForm.title} onChange={(e) => setMaintForm({ ...maintForm, title: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMaintModal(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Submit</button>
          </div>
        </form>
      </Modal>

      <Modal open={lfModal} onClose={() => setLfModal(false)} title="Log Lost & Found Item">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveLostAndFound(tenant.id, lfForm);
            setLfModal(false);
          }}
          className="space-y-4"
        >
          <input type="text" required placeholder="Item description" value={lfForm.item} onChange={(e) => setLfForm({ ...lfForm, item: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input type="text" required placeholder="Found location (e.g., Room 203)" value={lfForm.location} onChange={(e) => setLfForm({ ...lfForm, location: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input type="text" required placeholder="Found by staff member" value={lfForm.foundBy} onChange={(e) => setLfForm({ ...lfForm, foundBy: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLfModal(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Log Item</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
