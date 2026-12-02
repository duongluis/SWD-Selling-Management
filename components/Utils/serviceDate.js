// Ngày thực hiện dịch vụ (`serviceDate`, dạng 'YYYY-MM-DD').
// Ngày hoàn thành = ngày hẹn thực hiện; chỉ khi chưa hẹn ngày mới lấy ngày bấm "Hoàn thành".

// Ngày theo giờ VN (GMT+7) — tự cộng giờ thay vì Intl timeZone để chạy giống nhau trên mọi engine JS
const vnDateStr = (d) => new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);

const isDateStr = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** `completedDate` (ISO) ứng với một ngày thực hiện — 12h trưa giờ VN để xem ở múi giờ nào cũng đúng ngày */
export const completedDateFor = (serviceDate) =>
    isDateStr(serviceDate) ? new Date(`${serviceDate}T12:00:00+07:00`).toISOString() : null;

/**
 * Các trường ghi khi chuyển dịch vụ sang "Hoàn thành":
 * - Đã hẹn ngày thực hiện → ngày hoàn thành là ngày hẹn đó.
 * - Chưa hẹn → lấy hôm nay làm cả ngày hoàn thành lẫn ngày thực hiện.
 */
export const completionFields = (service) => {
    const fromAppointment = completedDateFor(service?.serviceDate);
    if (fromAppointment) return { completedDate: fromAppointment };
    const now = new Date();
    return { completedDate: now.toISOString(), serviceDate: vnDateStr(now) };
};

/** Ngày thực hiện để hiển thị; dịch vụ cũ hoàn thành trước khi có `serviceDate` thì lùi về ngày hoàn thành. */
export const serviceDateOf = (s) => {
    if (s?.serviceDate) return s.serviceDate;
    if (!s?.completedDate) return '';
    const d = new Date(s.completedDate);
    return isNaN(d) ? '' : vnDateStr(d);
};
