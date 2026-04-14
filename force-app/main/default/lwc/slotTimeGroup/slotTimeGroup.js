import { LightningElement, api } from 'lwc';

export default class SlotTimeGroup extends LightningElement {
    @api label;
    @api slots = [];
    @api timezone;

    get slotCount() {
        return this.slots ? this.slots.length : 0;
    }

    handleSlotClick(event) {
        this.dispatchEvent(new CustomEvent('slotclick', {
            detail: event.detail, bubbles: true, composed: true
        }));
    }

    handleSlotConfirm(event) {
        this.dispatchEvent(new CustomEvent('slotconfirm', {
            detail: event.detail, bubbles: true, composed: true
        }));
    }
}
