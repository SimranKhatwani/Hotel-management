import React from 'react';

const STATUS_MAP = {
  // Booking statuses
  Confirmed: 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]',
  'Checked-in': 'bg-[#EDF3F8] text-[#1E3A5F] border-[#C4D6E8]',
  'Checked-out': 'bg-[#F3F1EC] text-[#57534E] border-[#DED8CE]',
  Pending: 'bg-[#FCF6E8] text-[#854D0E] border-[#EAD6A4]',
  Cancelled: 'bg-[#FBF0F0] text-[#881337] border-[#ECC8CE]',
  'No-show': 'bg-[#FAF0F2] text-[#7F1D1D] border-[#E8C5CA]',
  // Room statuses
  Available: 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]',
  Occupied: 'bg-[#EDF3F8] text-[#1E3A5F] border-[#C4D6E8]',
  Reserved: 'bg-[#F3EFF8] text-[#4C1D95] border-[#D6CBEB]',
  Cleaning: 'bg-[#FCF6E8] text-[#854D0E] border-[#EAD6A4]',
  'Under Maintenance': 'bg-[#FDF3EB] text-[#9A3412] border-[#F0D1B8]',
  'Out of Service': 'bg-[#FBF0F0] text-[#881337] border-[#ECC8CE]',
  // Payment statuses
  Paid: 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]',
  'Partially Paid': 'bg-[#FCF6E8] text-[#854D0E] border-[#EAD6A4]',
  Failed: 'bg-[#FBF0F0] text-[#881337] border-[#ECC8CE]',
  Refunded: 'bg-[#F4F0F8] text-[#581C87] border-[#DCD0EC]',
  // Housekeeping / Orders / General
  Assigned: 'bg-[#F3EFF8] text-[#4C1D95] border-[#D6CBEB]',
  'In Progress': 'bg-[#EDF3F8] text-[#1E3A5F] border-[#C4D6E8]',
  Completed: 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]',
  Preparing: 'bg-[#FCF6E8] text-[#854D0E] border-[#EAD6A4]',
  Ready: 'bg-[#ECF6F4] text-[#115E59] border-[#BBE0DA]',
  Delivered: 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]',
  Active: 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]',
  Inactive: 'bg-[#F3F1EC] text-[#57534E] border-[#DED8CE]',
  Expired: 'bg-[#FBF0F0] text-[#881337] border-[#ECC8CE]',
  Open: 'bg-[#FCF6E8] text-[#854D0E] border-[#EAD6A4]',
  Resolved: 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]',
};

export default function StatusBadge({ status }) {
  const style = STATUS_MAP[status] || 'bg-[#F3F1EC] text-[#57534E] border-[#DED8CE]';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-semibold tracking-wide rounded border whitespace-nowrap ${style}`}
    >
      {status}
    </span>
  );
}
