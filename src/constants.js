/**
 * Default table/column config prototypes and allowed input types.
 */
(function (CT) {
    CT.protoOptions = {
        "url": null,
        "type": null,
        filter: null,
        "features": {
            "filtering": false,
            "sorting": false,
            "paging": false,
            "create": false,
            "update": false,
            /** @deprecated use rowActions items [{ action: "delete" }] */
            "delete": false,
            /** @deprecated use rowActions items [{ action: "clone" }] */
            "clone": false,
            "columnChooser": false,
            /** dbAPI CSV from the column panel: all fields, or the visible columns. */
            "csvExport": false,
            /** Leading checkbox column. Header checkbox toggles the current page. */
            "selection": false
        },
        /** Optional { meta(item, $row) } copied onto each selected record (id is always set). */
        selection: null,
        selectionAllLabel: "Toggle all",
        selectionRowLabel: "Select row",
        /**
         * Row action chrome: { display: "buttons"|"dropdown", items: [...] }.
         * Built-ins: delete, clone. Save/cancel come from features.update.
         */
        rowActions: null,
        /** Persist key for layout, filters, sort, and paging. Required for localStorage. */
        storageKey: null,
        /**
         * Extra suffix for saved filters, sort, and paging (e.g. company id).
         * Column layout ignores this and stays shared.
         */
        filterStorageScope: null,
        columnChooserLabel: "Columns",
        columnChooserResetLabel: "Reset columns",
        csvExportVisibleLabel: "Export CSV — visible fields",
        csvExportAllLabel: "Export CSV — all fields",
        /** Row cap sent as page[type][limit] on the CSV request. */
        csvExportLimit: 10000,
        "defaultInteraction": "view",
        "insertFormRow": {
            "position": "top"
        },
        /**
         * dbAPI POST duplicate policy. null leaves the insert URL unchanged.
         * String: "error" | "ignore" | "update".
         * Object: { action, fields }. fields is required for action "update".
         *   { qty: "add" } | ["qty:add"] | "qty:add" — operators set | add | sub.
         */
        onDuplicate: null,
        "tableAttrs": {
            "class": ""
        },
        "labelsRowAttrs": {

        },
        "dataRowAttrs": {

        },
        "filtersRowAttrs": null,
        /**
         * Where filter controls render when features.filtering is on.
         * "header" — inputs in the thead row (aligned to columns).
         * "above" — labeled fields in a bar before the table.
         */
        filterLayout: "header",
        /** Page size choices in paging footer <select> */
        pagingPageSizes: [10, 25, 50, 75],
        pagingDefaultSize: 10,
        /** Initial text in .no-data-tbody (overridden by noDataTemplate after init) */
        emptyRowMessage: null,
        pagingFooterLabel: "records per page. Total",
    };

    CT.protoColumnConfig = {
        label: null,
        name: null,
        hidden: false,
        /** When true, column chooser cannot hide this column (still reorderable). */
        locked: false,
        /**
         * Schema: start user-hidden (collapsed) until the user shows it in the chooser.
         * Unlike `hidden`, the column stays in the chooser / DOM. Ignored when `locked`.
         */
        defaultHidden: false,
        /** Runtime: user hid this column via chooser. Not a schema flag. */
        userHidden: false,
        /**
         * Sparse CSV: false omits the column. A string exports that field name
         * instead of `name` (the column name is still the chooser key).
         */
        export: true,
        /** CSS class(es) on header/filter/data/insert cells (alias: columnClass) */
        class: null,
        columnClass: null,
        attrs: {},
        features: {
            create: false,
            update: false,
            filter: false,
            sort: false
        },
        display: {
            template: null,
            events: []
        },
        /**
         * Shared insert+update defaults. Explicit insert/update win on conflict.
         * Example: input: { type: "number", required: true }
         */
        input: null,
        insert: {
            type: "text",
            default: null,
            value: null,
            placeholder: null,
            disabled: false,
            required: false,
            options: null,
            events: []
        },
        update: {
            type: "text",
            default: null,
            value: null,
            placeholder: null,
            disabled: false,
            required: false,
            options: null,
            template: null,
            events: []
        },
        filter: {
            type: "text",
            operator: "~=~",
            default: null,
            placeholder: "",
            options: null,
            /** Keep default across filter form reset / re-submit */
            persist: false,
            /** Override KGrid.configure({ filterDebounceMs }); 0 = submit immediately */
            debounceMs: null,
        }
    };

    CT.VALID_NATIVE_INPUT_TYPES = ["displayonly","text","textarea","number","date","datetime","time","checkbox","radio","file","password","email","url","search","tel","select","hidden"];
    /** @deprecated use VALID_NATIVE_INPUT_TYPES or isValidInputType() */
    CT.VALID_INPUT_TYPES = CT.VALID_NATIVE_INPUT_TYPES.slice();
    CT.VALID_NATIVE_FILTER_TYPES = CT.VALID_NATIVE_INPUT_TYPES.filter((t) => t !== "displayonly");
    /** @deprecated use isValidFilterType() */
    CT.VALID_FILTER_TYPES = CT.VALID_NATIVE_FILTER_TYPES.concat(["multi_select","date_range"]);

    CT.isValidInputType = function (type) {
        return CT.VALID_NATIVE_INPUT_TYPES.includes(type) || CT.isPluggableFieldType(type);
    };

    CT.isValidFilterType = function (type) {
        if (type === "displayonly") {
            return false;
        }
        return CT.VALID_NATIVE_FILTER_TYPES.includes(type) || CT.isPluggableFieldType(type);
    };
})(window.KGrid = window.KGrid || {});
