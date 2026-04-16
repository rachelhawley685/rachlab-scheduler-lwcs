import { LightningElement, api } from 'lwc';
import getWorkTypeGroups from '@salesforce/apex/WorkTypeGroupPickerController.getWorkTypeGroups';
import LABEL_AREAS_OF_INTEREST from '@salesforce/label/c.WorkTypeGroupPicker_AreasOfInterest';
import LABEL_ADDITIONAL_NOTES from '@salesforce/label/c.WorkTypeGroupPicker_AdditionalNotes';
import LABEL_SELECT_SERVICE from '@salesforce/label/c.WorkTypeGroupPicker_SelectService';
import LABEL_PLACEHOLDER from '@salesforce/label/c.WorkTypeGroupPicker_Placeholder';

export default class WorkTypeGroupPicker extends LightningElement {
    // === Flow Inputs ===
    @api validationErrors;
    @api filterByWorkTypeGroups;
    @api filterByResources;
    @api serviceResourceId;
    @api schedulingPolicyName;
    @api appointmentMode;

    // === Flow Outputs (backed by private state) ===
    _workTypeGroupId;
    _additionalInformation;
    _comments;

    @api get workTypeGroupId() { return this._workTypeGroupId; }
    set workTypeGroupId(val) { this._workTypeGroupId = val; }

    @api get additionalInformation() { return this._additionalInformation; }
    set additionalInformation(val) { this._additionalInformation = val; }

    @api get comments() { return this._comments; }
    set comments(val) { this._comments = val; }

    @api get formFactor() {
        if (typeof window === 'undefined') return 'Large';
        const w = window.innerWidth;
        if (w < 768) return 'Small';
        if (w < 1024) return 'Medium';
        return 'Large';
    }

    // === Labels ===
    labels = {
        areasOfInterest: LABEL_AREAS_OF_INTEREST,
        additionalNotes: LABEL_ADDITIONAL_NOTES,
        selectService: LABEL_SELECT_SERVICE,
        placeholder: LABEL_PLACEHOLDER
    };

    // === Internal State ===
    groups = [];
    isLoading = false;
    errorMessage;
    _selectedChecks = new Set();

    // === Lifecycle ===
    connectedCallback() {
        this._loadGroups();
        this._restoreState();
    }

    // === Data Loading ===
    async _loadGroups() {
        this.isLoading = true;
        this.errorMessage = undefined;
        try {
            const filterIds = this._parseFilterIds();
            this.groups = await getWorkTypeGroups({ filterByIds: filterIds });
        } catch (err) {
            this.errorMessage = err?.body?.message || err?.message || 'Failed to load services';
        } finally {
            this.isLoading = false;
        }
    }

    _parseFilterIds() {
        if (!this.filterByWorkTypeGroups) return null;
        const ids = this.filterByWorkTypeGroups.split(',').map(s => s.trim()).filter(Boolean);
        return ids.length > 0 ? ids : null;
    }

    // === Back-Navigation Restore ===
    _restoreState() {
        if (this._workTypeGroupId) {
            if (this._additionalInformation) {
                this._selectedChecks = new Set(
                    this._additionalInformation.split(';').map(s => s.trim()).filter(Boolean)
                );
            }
        }
    }

    // === Computed Properties ===
    get hasGroups() {
        return this.groups.length > 0;
    }

    get showContent() {
        return !this.isLoading && !this.errorMessage;
    }

    get cardList() {
        return this.groups.map(g => ({
            ...g,
            isSelected: g.id === this._workTypeGroupId,
            cardClass: g.id === this._workTypeGroupId ? 'card card-selected' : 'card',
            hasAdditionalInfo: g.additionalInformationValues && g.additionalInformationValues.length > 0
        }));
    }

    get selectedGroup() {
        return this.groups.find(g => g.id === this._workTypeGroupId) || null;
    }

    get showExpanded() {
        return this._workTypeGroupId != null;
    }

    get expandedHasAdditionalInfo() {
        const sg = this.selectedGroup;
        return sg && sg.additionalInformationValues && sg.additionalInformationValues.length > 0;
    }

    get expandedCheckboxes() {
        const sg = this.selectedGroup;
        if (!sg || !sg.additionalInformationValues) return [];
        // Each item is { label, value } from Apex PicklistOption
        return sg.additionalInformationValues.map(opt => ({
            label: opt.label,
            value: opt.value,
            checked: this._selectedChecks.has(opt.value)
        }));
    }

    // === Event Handlers ===
    handleCardSelect(event) {
        const groupId = event.currentTarget.dataset.id;

        if (this._workTypeGroupId === groupId) {
            // Clicking the same card deselects it
            this._workTypeGroupId = null;
            this._additionalInformation = null;
            this._comments = null;
            this._selectedChecks.clear();
            return;
        }

        this._workTypeGroupId = groupId;
        this._selectedChecks.clear();
        this._additionalInformation = null;
    }

    handleExpandedClick(event) {
        // Stop clicks on checkboxes/textarea from bubbling to card select
        event.stopPropagation();
    }

    handleCheckboxChange(event) {
        const val = event.target.dataset.value;
        if (event.target.checked) {
            this._selectedChecks.add(val);
        } else {
            this._selectedChecks.delete(val);
        }
        this._syncAdditionalInformation();
    }

    handleCommentsChange(event) {
        this._comments = event.target.value;
    }

    _syncAdditionalInformation() {
        if (this._selectedChecks.size === 0) {
            this._additionalInformation = null;
        } else {
            this._additionalInformation = [...this._selectedChecks].join(';');
        }
    }

    // === Flow Validation ===
    @api
    validate() {
        if (!this._workTypeGroupId) {
            return {
                isValid: false,
                errorMessage: this.labels.selectService
            };
        }
        return { isValid: true };
    }
}
