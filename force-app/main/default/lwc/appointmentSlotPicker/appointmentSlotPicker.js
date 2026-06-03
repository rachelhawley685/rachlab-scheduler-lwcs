import { LightningElement, api, track } from 'lwc';
import getSlots from '@salesforce/apex/SchedulerSlotService.getSlots';
import getWorkTypeGroupInfo from '@salesforce/apex/SchedulerSlotService.getWorkTypeGroupInfo';
import getExistingAppointments from '@salesforce/apex/SchedulerSlotService.getExistingAppointments';

export default class AppointmentSlotPicker extends LightningElement {
    // === Flow Inputs (match lwrTimeSlot contract) ===
    @api isAnonymousBooking = false;
    @api workTypeGroupId;
    @api serviceResourceId;
    @api serviceResources;
    @api serviceTerritoryId;
    @api currStartDate;
    @api isInbound = false;
    @api validationErrors;
    @api showTimeZonePicklist = false;

    // v2 inputs
    @api contactId;
    @api timezone;

    // Custom config
    @api lookbackDays = 14;
    @api morningCutoff = 12;
    @api afternoonCutoff = 17;

    // === Flow Outputs ===
    _selectedStartTime;
    _selectedEndTime;
    _selectedTimezone;
    _changePrimary = false;

    @api get selectedStartTime() { return this._selectedStartTime; }
    set selectedStartTime(val) { this._selectedStartTime = val; }

    @api get selectedEndTime() { return this._selectedEndTime; }
    set selectedEndTime(val) { this._selectedEndTime = val; }

    @api get selectedTimezone() { return this._selectedTimezone; }
    @api get changePrimary() { return this._changePrimary; }

    @api get schedStartTime() {
        return this._selectedStartTime ? new Date(this._selectedStartTime) : null;
    }
    @api get schedEndTime() {
        return this._selectedEndTime ? new Date(this._selectedEndTime) : null;
    }

    // === Internal State ===
    @track allSlots = {};
    @track workTypeInfo;
    @track existingAppointments = [];
    selectedDateStr;
    isLoading = false;
    errorMessage;
    resolvedTimezone;
    bannerDismissed = false;

    // === Lifecycle ===
    connectedCallback() {
        this.resolvedTimezone = this.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
        this._selectedTimezone = this.resolvedTimezone;
        this._initDates();
        this._loadWorkTypeInfo();
        this._fetchSlots();
        this._checkExistingAppointments();
    }

    // === Date Window ===
    _initDates() {
        const today = new Date();
        this._windowStart = today;
        this._windowEnd = new Date(today);
        this._windowEnd.setDate(this._windowEnd.getDate() + this.lookbackDays);
        this.selectedDateStr = this._toDateStr(today);
    }

    // === API Calls ===
    async _loadWorkTypeInfo() {
        if (!this.workTypeGroupId) return;
        try {
            this.workTypeInfo = await getWorkTypeGroupInfo({
                workTypeGroupId: this.workTypeGroupId,
                serviceTerritoryId: this.serviceTerritoryId || null
            });
        } catch (err) {
            console.error('Failed to load WorkTypeGroup info', err);
        }
    }

    async _fetchSlots() {
        if (!this.workTypeGroupId || !this.serviceTerritoryId) {
            this.errorMessage = 'Missing required configuration (WorkTypeGroup or ServiceTerritory).';
            return;
        }

        this.isLoading = true;
        this.errorMessage = undefined;

        try {
            const result = await getSlots({
                workTypeGroupId: this.workTypeGroupId,
                serviceTerritoryId: this.serviceTerritoryId,
                serviceResourceId: this.serviceResourceId || null,
                startDate: this._windowStart.toISOString(),
                endDate: this._windowEnd.toISOString(),
                isAnonymousBooking: this.isAnonymousBooking,
                accountId: null
            });

            const parsed = JSON.parse(result);
            this._processSlots(parsed);
        } catch (err) {
            const detail = err?.body?.message || err?.message || JSON.stringify(err);
            this.errorMessage = 'Unable to load available times: ' + detail;
        } finally {
            this.isLoading = false;
        }
    }

    async _checkExistingAppointments() {
        if (!this.contactId || !this.workTypeGroupId) return;
        try {
            this.existingAppointments = await getExistingAppointments({
                workTypeGroupId: this.workTypeGroupId,
                contactId: this.contactId,
                lookbackDays: this.lookbackDays
            });
        } catch (err) {
            console.error('Failed to check existing appointments', err);
        }
    }

    _processSlots(apiOutput) {
        const slotsByDay = {};
        const candidates = (apiOutput && apiOutput.candidates) || [];

        candidates.forEach(candidate => {
            const dateStr = candidate.startTime.split('T')[0];
            if (!slotsByDay[dateStr]) {
                slotsByDay[dateStr] = [];
            }

            const existing = slotsByDay[dateStr].find(s => s.startTime === candidate.startTime);
            if (existing) {
                const newResources = candidate.resources || [];
                newResources.forEach(r => {
                    if (!existing.resources.includes(r)) {
                        existing.resources.push(r);
                    }
                });
            } else {
                slotsByDay[dateStr].push({
                    startTime: candidate.startTime,
                    endTime: candidate.endTime,
                    territoryId: candidate.territoryId,
                    resources: [...(candidate.resources || [])]
                });
            }
        });

        this.allSlots = slotsByDay;

        // Auto-select first available day and earliest slot
        const firstAvailable = Object.keys(slotsByDay).sort().find(d => slotsByDay[d].length > 0);
        if (firstAvailable) {
            this.selectedDateStr = firstAvailable;
            const earliest = slotsByDay[firstAvailable][0];
            this._selectedStartTime = earliest.startTime;
            this._selectedEndTime = earliest.endTime;
            this._selectedTimezone = this.resolvedTimezone;
            if (earliest.resources && earliest.resources.length > 0) {
                this.serviceResourceId = earliest.resources[0];
            }
        }
    }

    // === Computed Properties ===
    get availabilityMap() {
        const map = {};
        Object.keys(this.allSlots).forEach(dateStr => {
            map[dateStr] = this.allSlots[dateStr].length;
        });
        return map;
    }

    get slotsForSelectedDay() {
        return this.allSlots[this.selectedDateStr] || [];
    }

    get selectedDayLabel() {
        if (!this.selectedDateStr) return '';
        const d = new Date(this.selectedDateStr + 'T12:00:00');
        return d.toLocaleDateString('en-US', {
            weekday: 'short', month: 'short', day: 'numeric',
            timeZone: this.resolvedTimezone || undefined
        });
    }

    get timeGroups() {
        const slots = this.slotsForSelectedDay;
        const morning = [];
        const afternoon = [];
        const evening = [];

        slots.forEach(slot => {
            const hour = new Date(slot.startTime).getHours();
            const entry = {
                key: slot.startTime,
                startTime: slot.startTime,
                endTime: slot.endTime,
                resourceId: slot.resources && slot.resources.length > 0 ? slot.resources[0] : null
            };

            if (hour < this.morningCutoff) {
                morning.push(entry);
            } else if (hour < this.afternoonCutoff) {
                afternoon.push(entry);
            } else {
                evening.push(entry);
            }
        });

        const groups = [];
        if (morning.length) groups.push({ label: 'Morning', key: 'morning', slots: morning });
        if (afternoon.length) groups.push({ label: 'Afternoon', key: 'afternoon', slots: afternoon });
        if (evening.length) groups.push({ label: 'Evening', key: 'evening', slots: evening });
        return groups;
    }

    get showSplitPanel() {
        return !this.isLoading && !this.errorMessage;
    }

    get hasSlots() {
        return this.slotsForSelectedDay.length > 0;
    }

    get showEmpty() {
        return this.slotsForSelectedDay.length === 0;
    }

    get durationLabel() {
        if (!this.workTypeInfo || !this.workTypeInfo.duration) return '';
        const val = this.workTypeInfo.duration;
        const type = (this.workTypeInfo.durationType || 'Minutes').toLowerCase();

        if (type === 'hours') {
            const whole = Math.floor(val);
            const fracMins = Math.round((val - whole) * 60);
            if (whole === 0) return `${fracMins} min`;
            return fracMins ? `${whole} hr ${fracMins} min` : `${whole} hr`;
        }
        if (val < 60) return `${val} min`;
        const hrs = Math.floor(val / 60);
        const rem = val % 60;
        return rem ? `${hrs} hr ${rem} min` : `${hrs} hr`;
    }

    get timezoneLabel() {
        return this.resolvedTimezone || '';
    }

    // --- Next Available ---
    get nextAvailableSlot() {
        const allDays = Object.keys(this.allSlots).sort();
        for (const day of allDays) {
            if (this.allSlots[day].length > 0) {
                return this.allSlots[day][0];
            }
        }
        return null;
    }

    get nextAvailableLabel() {
        const slot = this.nextAvailableSlot;
        if (!slot) return '';
        const dt = new Date(slot.startTime);
        const dateStr = dt.toLocaleDateString('en-US', {
            month: 'short', day: 'numeric',
            timeZone: this.resolvedTimezone || undefined
        });
        const timeStr = dt.toLocaleTimeString('en-US', {
            hour: 'numeric', minute: '2-digit',
            timeZone: this.resolvedTimezone || undefined
        });
        return `Next Available: ${dateStr}, ${timeStr}`;
    }

    get hasNextAvailable() {
        return this.nextAvailableSlot != null && !this.isLoading;
    }

    // --- Duplicate Banner ---
    get showDuplicateBanner() {
        return this.existingAppointments.length > 0 && !this.bannerDismissed;
    }

    get duplicateBannerText() {
        if (this.existingAppointments.length === 0) return '';
        const appt = this.existingAppointments[0];
        const dt = new Date(appt.startTime);
        const dateStr = dt.toLocaleDateString('en-US', {
            month: 'short', day: 'numeric',
            timeZone: this.resolvedTimezone || undefined
        });
        const timeStr = dt.toLocaleTimeString('en-US', {
            hour: 'numeric', minute: '2-digit',
            timeZone: this.resolvedTimezone || undefined
        });
        return `You already have a ${appt.workTypeName} appointment on ${dateStr} at ${timeStr}.`;
    }

    // === Event Handlers ===
    handleDaySelect(event) {
        this.selectedDateStr = event.detail.date;
    }

    handleSlotSelect(event) {
        const { startTime, endTime, resourceId } = event.detail;
        this._selectedStartTime = startTime;
        this._selectedEndTime = endTime;
        this._selectedTimezone = this.resolvedTimezone;
        if (resourceId) {
            this.serviceResourceId = resourceId;
        }
    }

    handleNextAvailable() {
        const slot = this.nextAvailableSlot;
        if (!slot) return;
        const dateStr = slot.startTime.split('T')[0];

        const calendarEl = this.template.querySelector('c-slot-calendar');
        if (calendarEl) {
            calendarEl.goToDate(dateStr);
        }

        this.selectedDateStr = dateStr;
        this._selectedStartTime = slot.startTime;
        this._selectedEndTime = slot.endTime;
        this._selectedTimezone = this.resolvedTimezone;
        if (slot.resources && slot.resources.length > 0) {
            this.serviceResourceId = slot.resources[0];
        }
    }

    handleDismissBanner() {
        this.bannerDismissed = true;
    }

    // === Flow Validation ===
    @api
    validate() {
        if (!this._selectedStartTime || !this._selectedEndTime) {
            return {
                isValid: false,
                errorMessage: 'Please select an appointment time before continuing.'
            };
        }
        return { isValid: true };
    }

    // === Utilities ===
    _toDateStr(date) {
        return date.toISOString().split('T')[0];
    }
}
