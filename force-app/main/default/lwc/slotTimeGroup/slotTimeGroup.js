import { LightningElement, api } from 'lwc';

export default class SlotTimeGroup extends LightningElement {
    @api label;           // 'Morning', 'Afternoon', 'Evening'
    @api slots = [];      // [{ key, startTime, endTime }]
    @api selectedKey;     // startTime of the currently selected slot
    @api timezone;        // IANA timezone string

    get slotCount() {
        return this.slots ? this.slots.length : 0;
    }

    get chipSlots() {
        return (this.slots || []).map(slot => ({
            ...slot,
            label: this._formatTime(slot.startTime),
            isSelected: slot.key === this.selectedKey,
            chipClass: slot.key === this.selectedKey
                ? 'chip chip_selected'
                : 'chip'
        }));
    }

    handleChipClick(event) {
        const startTime = event.currentTarget.dataset.start;
        const endTime = event.currentTarget.dataset.end;
        const resourceId = event.currentTarget.dataset.resource || null;
        this.dispatchEvent(new CustomEvent('slotselect', {
            detail: { startTime, endTime, resourceId },
            bubbles: true,
            composed: true
        }));
    }

    _formatTime(isoStr) {
        if (!isoStr) return '';
        const dt = new Date(isoStr);
        return dt.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            timeZone: this.timezone || undefined
        });
    }
}
