import { LightningElement, api } from 'lwc';

export default class SlotCalendar extends LightningElement {
    @api selectedDate;         // 'YYYY-MM-DD'
    @api availabilityMap = {}; // { 'YYYY-MM-DD': slotCount }
    @api timezone;             // IANA timezone string

    _displayYear;
    _displayMonth; // 0-indexed

    connectedCallback() {
        const target = this.selectedDate ? new Date(this.selectedDate + 'T12:00:00') : new Date();
        this._displayYear = target.getFullYear();
        this._displayMonth = target.getMonth();
    }

    get monthLabel() {
        const date = new Date(this._displayYear, this._displayMonth, 1);
        return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }

    get weekdays() {
        return ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    }

    get calendarDays() {
        const year = this._displayYear;
        const month = this._displayMonth;
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const today = new Date();
        const todayStr = this._formatDateStr(today.getFullYear(), today.getMonth() + 1, today.getDate());

        const days = [];

        // Leading blanks for days before the 1st
        for (let i = 0; i < firstDay; i++) {
            days.push({ key: `blank-${i}`, dayNum: '', dateStr: '', isBlank: true,
                         isSelected: false, hasSlots: false, isPast: false, className: 'cal-day cal-day_blank' });
        }

        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = this._formatDateStr(year, month + 1, d);
            const slotCount = this.availabilityMap[dateStr] || 0;
            const isSelected = dateStr === this.selectedDate;
            const isPast = dateStr < todayStr;
            const hasSlots = slotCount > 0;

            let cls = 'cal-day';
            if (isSelected) cls += ' cal-day_selected';
            if (isPast) cls += ' cal-day_past';
            if (!hasSlots && !isPast) cls += ' cal-day_empty';

            days.push({
                key: dateStr,
                dayNum: d,
                dateStr,
                isBlank: false,
                isSelected,
                hasSlots,
                isPast,
                className: cls,
                dotClass: hasSlots ? 'cal-dot cal-dot_available' : 'cal-dot'
            });
        }

        return days;
    }

    handlePrevMonth() {
        if (this._displayMonth === 0) {
            this._displayMonth = 11;
            this._displayYear--;
        } else {
            this._displayMonth--;
        }
    }

    handleNextMonth() {
        if (this._displayMonth === 11) {
            this._displayMonth = 0;
            this._displayYear++;
        } else {
            this._displayMonth++;
        }
    }

    handleDayClick(event) {
        const dateStr = event.currentTarget.dataset.date;
        if (!dateStr) return;
        const today = new Date();
        const todayStr = this._formatDateStr(today.getFullYear(), today.getMonth() + 1, today.getDate());
        if (dateStr < todayStr) return;

        this.dispatchEvent(new CustomEvent('dayselect', {
            detail: { date: dateStr }
        }));
    }

    @api
    goToDate(dateStr) {
        if (!dateStr) return;
        const d = new Date(dateStr + 'T12:00:00');
        this._displayYear = d.getFullYear();
        this._displayMonth = d.getMonth();
    }

    _formatDateStr(year, month, day) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
}
