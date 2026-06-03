import { LightningElement, api, wire } from 'lwc';
import getReviewContext from '@salesforce/apex/SchedulerReviewController.getReviewContext';

export default class SchedulerReviewScreen extends LightningElement {
    // === Flow Inputs — data for JSON output ===
    @api workTypeGroupId;
    @api serviceTerritoryId;
    @api serviceResourceId;
    @api selectedStartTime;   // String version
    @api selectedEndTime;     // String version
    @api schedStartTime;      // DateTime version (from ServiceAppointment.SchedStartTime)
    @api schedEndTime;        // DateTime version (from ServiceAppointment.SchedEndTime)
    @api selectedTimezone;
    @api parentRecordId;
    @api appointmentType;
    @api isAnonymousBooking = false;
    @api schedulingPolicyName;
    @api serviceResources;
    @api additionalInformation;

    // === Internal State ===
    _description;
    _descriptionInitialized = false;
    _comments;

    @api
    get comments() { return this._comments; }
    set comments(val) {
        this._comments = val;
        if (!this._descriptionInitialized) {
            this._description = val || '';
            this._descriptionInitialized = true;
        }
    }
    _ctxWorkTypeGroupName;
    _ctxIconName;
    _ctxResourceName;
    _legacyWorkTypeName;
    _legacyResourceName;
    _legacyDuration;

    // Legacy @api setters retained for back-compat with existing flow versions.
    // New flows should not pass these — values come from Apex lookup instead.
    @api set workTypeName(val) { this._legacyWorkTypeName = val; }
    get workTypeName() { return this._ctxWorkTypeGroupName || this._legacyWorkTypeName || ''; }

    @api set resourceName(val) { this._legacyResourceName = val; }
    get resourceName() { return this._ctxResourceName || this._legacyResourceName || ''; }

    @api set duration(val) { this._legacyDuration = val; }
    get duration() {
        if (this._resolvedStartTime && this._resolvedEndTime) {
            const minutes = Math.round((new Date(this._resolvedEndTime) - new Date(this._resolvedStartTime)) / 60000);
            if (minutes > 0) {
                if (minutes < 60) return `${minutes} min`;
                const hours = Math.floor(minutes / 60);
                const rem = minutes % 60;
                if (rem === 0) return `${hours} hr`;
                return `${hours} hr ${rem} min`;
            }
        }
        return this._legacyDuration || '';
    }

    @wire(getReviewContext, { workTypeGroupId: '$workTypeGroupId', serviceResourceId: '$serviceResourceId' })
    wiredContext({ data }) {
        if (data) {
            this._ctxWorkTypeGroupName = data.workTypeGroupName;
            this._ctxIconName = data.iconName;
            this._ctxResourceName = data.resourceName;
        }
    }

    get _resolvedStartTime() {
        return this.selectedStartTime || (this.schedStartTime ? new Date(this.schedStartTime).toISOString() : null);
    }

    get _resolvedEndTime() {
        return this.selectedEndTime || (this.schedEndTime ? new Date(this.schedEndTime).toISOString() : null);
    }

    get formattedDate() {
        if (!this._resolvedStartTime) return '';
        const dt = new Date(this._resolvedStartTime);
        return dt.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            timeZone: this.selectedTimezone || undefined
        });
    }

    get formattedTimeRange() {
        if (!this._resolvedStartTime || !this._resolvedEndTime) return '';
        const start = new Date(this._resolvedStartTime);
        const end = new Date(this._resolvedEndTime);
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

    get workTypeIconName() {
        return this._ctxIconName || 'standard:service_appointment';
    }

    get showResource() {
        return !!this.resourceName;
    }

    get appointmentTypeDisplay() {
        return this.appointmentType || '';
    }

    get areasOfInterestList() {
        if (!this.additionalInformation) return '';
        return this.additionalInformation.split(';').map(s => s.trim()).filter(Boolean).join(', ');
    }

    get showAreasOfInterest() {
        return !!this.areasOfInterestList;
    }

    get hasMissingInputs() {
        return !this._resolvedStartTime || !this.serviceTerritoryId;
    }

    get descriptionValue() {
        return this._description || '';
    }

    handleDescriptionChange(event) {
        this._description = event.target.value;
    }

    _normalizeDateTime(isoStr) {
        if (!isoStr) return '';
        const dt = new Date(isoStr);
        return dt.toISOString().replace(/Z$/, '').split('.')[0] + '.000Z';
    }

    @api
    get serviceAppointmentFields() {
        const fields = {
            SchedStartTime: this._normalizeDateTime(this._resolvedStartTime),
            SchedEndTime: this._normalizeDateTime(this._resolvedEndTime),
            ServiceTerritoryId: this.serviceTerritoryId || '',
            ServiceResourceId: this.serviceResourceId || '',
            WorkTypeGroupId: this.workTypeGroupId || '',
            ParentRecordId: this.parentRecordId || '',
            IsAnonymousBooking: !!this.isAnonymousBooking,
            isSlotChanged: false,
            AppointmentType: this.appointmentType || '',
            Description: '',
            Subject: '',
            Phone: '',
            Email: '',
            AdditionalInformation: this.additionalInformation || '',
            Comments: this._description || ''
        };

        return JSON.stringify(fields);
    }

    @api
    validate() {
        return { isValid: true };
    }
}
