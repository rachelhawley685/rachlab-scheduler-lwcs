import { LightningElement, api } from 'lwc';

export default class SchedulerReviewScreen extends LightningElement {
    // === Flow Inputs — data for JSON output ===
    @api workTypeGroupId;
    @api serviceTerritoryId;
    @api serviceResourceId;
    @api selectedStartTime;
    @api selectedEndTime;
    @api selectedTimezone;
    @api parentRecordId;
    @api appointmentType;
    @api isAnonymousBooking = false;
    @api schedulingPolicyName;
    @api serviceResources;

    // === Flow Inputs — display only ===
    @api workTypeName;
    @api resourceName;
    @api duration;

    // === Internal State ===
    _description = '';

    // === Computed Display Properties ===
    get formattedDate() {
        if (!this.selectedStartTime) return '';
        const dt = new Date(this.selectedStartTime);
        return dt.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            timeZone: this.selectedTimezone || undefined
        });
    }

    get formattedTimeRange() {
        if (!this.selectedStartTime || !this.selectedEndTime) return '';
        const start = new Date(this.selectedStartTime);
        const end = new Date(this.selectedEndTime);
        const opts = {
            hour: 'numeric',
            minute: '2-digit',
            timeZone: this.selectedTimezone || undefined
        };
        const startStr = start.toLocaleTimeString('en-US', opts);
        const endStr = end.toLocaleTimeString('en-US', opts);
        return `${startStr} – ${endStr}`;
    }

    get timezoneDisplay() {
        return this.selectedTimezone || '';
    }

    get showResource() {
        return !!this.resourceName;
    }

    get appointmentTypeDisplay() {
        return this.appointmentType || '';
    }

    get hasMissingInputs() {
        return !this.selectedStartTime || !this.serviceTerritoryId;
    }

    // === Comments Handler ===
    handleDescriptionChange(event) {
        this._description = event.target.value;
    }

    // === JSON Output ===
    _normalizeDateTime(isoStr) {
        if (!isoStr) return '';
        const dt = new Date(isoStr);
        return dt.toISOString().replace(/Z$/, '').split('.')[0] + '.000Z';
    }

    @api
    get serviceAppointmentFields() {
        const fields = {
            SchedStartTime: this._normalizeDateTime(this.selectedStartTime),
            SchedEndTime: this._normalizeDateTime(this.selectedEndTime),
            ServiceTerritoryId: this.serviceTerritoryId || '',
            ServiceResourceId: this.serviceResourceId || '',
            WorkTypeGroupId: this.workTypeGroupId || '',
            ParentRecordId: this.parentRecordId || '',
            IsAnonymousBooking: this.isAnonymousBooking ? 'True' : 'False',
            isSlotChanged: 'false',
            schedulingPolicyName: this.schedulingPolicyName || '',
            AppointmentType: this.appointmentType || ''
        };

        if (this._description) {
            fields.Description = this._description;
        }

        return JSON.stringify(fields);
    }

    // === Flow Validation ===
    @api
    validate() {
        return { isValid: true };
    }
}
