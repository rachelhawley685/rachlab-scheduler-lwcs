import { LightningElement, api } from 'lwc';

const VISIBLE_DAYS = 7;

export default class SlotDayStrip extends LightningElement {
    @api selectedDate;
    @api availabilityMap = {};
    @api startDate;
    @api endDate;
    @api timezone;

    _offset = 0;

    get days() {
        const result = [];
        if (!this.startDate) return result;
        const start = new Date(this.startDate + 'T00:00:00');
        const end = this.endDate ? new Date(this.endDate + 'T00:00:00') : new Date(start);
        end.setDate(end.getDate() + 14);

        const current = new Date(start);
        while (current <= end) {
            const dateStr = current.toISOString().split('T')[0];
            const count = this.availabilityMap[dateStr] || 0;
            result.push({
                key: dateStr,
                dateStr,
                weekday: current.toLocaleDateString([], { weekday: 'short', timeZone: this.timezone || undefined }),
                dayNum: current.getDate(),
                isSelected: dateStr === this.selectedDate,
                slotCount: count,
                hasSlots: count > 0,
                className: `day-btn${dateStr === this.selectedDate ? ' day-btn_selected' : ''}${count === 0 ? ' day-btn_empty' : ''}`,
                dotClass: `day-dot${count > 0 ? ' day-dot_available' : ''}`
            });
            current.setDate(current.getDate() + 1);
        }
        return result;
    }

    get visibleDays() {
        return this.days.slice(this._offset, this._offset + VISIBLE_DAYS);
    }

    get isPrevDisabled() {
        return this._offset <= 0;
    }

    get isNextDisabled() {
        return this._offset + VISIBLE_DAYS >= this.days.length;
    }

    handlePrev() {
        if (this._offset > 0) {
            this._offset = Math.max(0, this._offset - VISIBLE_DAYS);
        }
    }

    handleNext() {
        if (this._offset + VISIBLE_DAYS < this.days.length) {
            this._offset += VISIBLE_DAYS;
        }
    }

    handleDayClick(event) {
        const dateStr = event.currentTarget.dataset.date;
        this.dispatchEvent(new CustomEvent('dayselect', {
            detail: { date: dateStr }
        }));
    }
}
