import { LightningElement, api } from 'lwc';

export default class SlotCard extends LightningElement {
    @api startTime;
    @api endTime;
    @api timezone;
    @api isSelected = false;
    @api isExpanded = false;

    get formattedTime() {
        if (!this.startTime) return '';
        const dt = new Date(this.startTime);
        return dt.toLocaleTimeString([], {
            hour: 'numeric',
            minute: '2-digit',
            timeZone: this.timezone || undefined
        });
    }

    get formattedDuration() {
        if (!this.startTime || !this.endTime) return '';
        const start = new Date(this.startTime);
        const end = new Date(this.endTime);
        const mins = Math.round((end - start) / 60000);
        return `${mins} min`;
    }

    get cardClass() {
        let cls = 'slot-card';
        if (this.isExpanded) cls += ' slot-card_expanded';
        if (this.isSelected) cls += ' slot-card_selected';
        return cls;
    }

    handleClick() {
        this.dispatchEvent(new CustomEvent('slotclick', {
            detail: { startTime: this.startTime, endTime: this.endTime }
        }));
    }

    handleConfirm(event) {
        event.stopPropagation();
        this.dispatchEvent(new CustomEvent('slotconfirm', {
            detail: { startTime: this.startTime, endTime: this.endTime }
        }));
    }

    handleKeydown(event) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            this.handleClick();
        }
    }
}
