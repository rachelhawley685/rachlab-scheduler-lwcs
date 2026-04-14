import { LightningElement, api, track } from 'lwc';
import getSlots from '@salesforce/apex/SchedulerSlotService.getSlots';
import getWorkTypeGroupInfo from '@salesforce/apex/SchedulerSlotService.getWorkTypeGroupInfo';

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

    // DateTime outputs for flow (ServiceAppointment.SchedStartTime/SchedEndTime)
    @api get schedStartTime() {
        return this._selectedStartTime ? new Date(this._selectedStartTime) : null;
    }
    @api get schedEndTime() {
        return this._selectedEndTime ? new Date(this._selectedEndTime) : null;
    }

    // === Internal State ===
    @track allSlots = {};
    @track workTypeInfo;
    selectedDateStr;
    expandedSlotKey;
    isLoading = false;
    errorMessage;
    resolvedTimezone;

    // === Lifecycle ===
    connectedCallback() {
        this._initTimezone();
        this._initDates();
        this._loadWorkTypeInfo();
        this._fetchSlots();
    }

    // === Timezone ===
    _initTimezone() {
        this.resolvedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    }

    // === Date Window ===
    _initDates() {
        const today = new Date();
        this._windowStart = today;
        this._windowEnd = new Date(today);
        this._windowEnd.setDate(this._windowEnd.getDate() + this.lookbackDays);
        this.selectedDateStr = this._toDateStr(today);
    }

    get windowStartStr() {
        return this._windowStart ? this._toDateStr(this._windowStart) : '';
    }

    get windowEndStr() {
        return this._windowEnd ? this._toDateStr(this._windowEnd) : '';
    }

    // === API Calls ===
    async _loadWorkTypeInfo() {
        if (!this.workTypeGroupId) return;
        try {
            this.workTypeInfo = await getWorkTypeGroupInfo({ workTypeGroupId: this.workTypeGroupId });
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
            this.errorMessage = 'Unable to load available times. Please try again.';
            console.error('GetAppointmentSlots error', err);
        } finally {
            this.isLoading = false;
        }
    }

    _processSlots(apiOutput) {
        const slotsByDay = {};

        if (apiOutput && apiOutput.timeSlots) {
            apiOutput.timeSlots.forEach(slot => {
                const dateStr = slot.startTime.split('T')[0];
                if (!slotsByDay[dateStr]) {
                    slotsByDay[dateStr] = [];
                }
                slotsByDay[dateStr].push({
                    startTime: slot.startTime,
                    endTime: slot.endTime,
                    territoryId: slot.territoryId,
                    remainingAppointments: slot.remainingAppointments
                });
            });
        }

        this.allSlots = slotsByDay;

        if (!slotsByDay[this.selectedDateStr] || slotsByDay[this.selectedDateStr].length === 0) {
            const firstAvailable = Object.keys(slotsByDay).sort().find(d => slotsByDay[d].length > 0);
            if (firstAvailable) {
                this.selectedDateStr = firstAvailable;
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
                isExpanded: this.expandedSlotKey === slot.startTime,
                isSelected: this._selectedStartTime === slot.startTime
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
        if (morning.length) groups.push({ label: 'Morning', slots: morning });
        if (afternoon.length) groups.push({ label: 'Afternoon', slots: afternoon });
        if (evening.length) groups.push({ label: 'Evening', slots: evening });
        return groups;
    }

    get hasSlots() {
        return !this.isLoading && this.slotsForSelectedDay.length > 0;
    }

    get showEmpty() {
        return !this.isLoading && !this.errorMessage && this.slotsForSelectedDay.length === 0;
    }

    get durationLabel() {
        if (!this.workTypeInfo || !this.workTypeInfo.duration) return '';
        const mins = this.workTypeInfo.duration;
        if (mins < 60) return `${mins} min`;
        const hrs = Math.floor(mins / 60);
        const rem = mins % 60;
        return rem ? `${hrs} hr ${rem} min` : `${hrs} hr`;
    }

    // === Event Handlers ===
    handleDaySelect(event) {
        this.selectedDateStr = event.detail.date;
        this.expandedSlotKey = null;
    }

    handleSlotClick(event) {
        const { startTime } = event.detail;
        this.expandedSlotKey = this.expandedSlotKey === startTime ? null : startTime;
    }

    handleSlotConfirm(event) {
        const { startTime, endTime } = event.detail;
        this._selectedStartTime = startTime;
        this._selectedEndTime = endTime;
        this._selectedTimezone = this.resolvedTimezone;
        this.expandedSlotKey = null;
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
