/*! @logimaxx/kgrid | (c) Logimaxx System SRL — proprietary | https://logimaxx.ro | built 2026-12-07T13:10:45.558Z */

/* --- configure.js --- */
/**
 * Host-app integration: call KGrid.configure({ ... }) before mounting tables.
 */
(function (CT) {
    /**
     * Flag is on when the API/form value is true, 1, or "1".
     * @param {*} v
     * @returns {boolean}
     */
    CT.isFlagOn = function (v) {
        return v === true || v === 1 || v === "1";
    };

    /**
     * Walk form.elements (includes fields associated via form="id").
     * Checkboxes always emit "1" or "0" — FormData omits unchecked boxes.
     * @param {HTMLFormElement} form
     * @returns {Record<string, *>}
     */
    function defaultSerializeForm(form) {
        const out = {};
        const els = form && form.elements;
        if (!els) {
            return out;
        }
        for (let i = 0; i < els.length; i++) {
            const el = els[i];
            const name = el.name;
            if (!name || el.disabled) {
                continue;
            }
            const type = el.type;
            if (type === "submit" || type === "button" || type === "reset" || type === "file") {
                continue;
            }
            if (type === "checkbox") {
                out[name] = el.checked ? "1" : "0";
                continue;
            }
            if (type === "radio") {
                if (!el.checked) {
                    continue;
                }
                out[name] = el.value;
                continue;
            }
            if (el.tagName === "SELECT" && el.multiple) {
                out[name] = Array.from(el.selectedOptions).map(function (o) {
                    return o.value;
                });
                continue;
            }
            const value = el.value;
            if (Object.prototype.hasOwnProperty.call(out, name)) {
                if (!Array.isArray(out[name])) {
                    out[name] = [out[name]];
                }
                out[name].push(value);
            } else {
                out[name] = value;
            }
        }
        return out;
    }

    CT.serializeFormDefault = defaultSerializeForm;

    const defaultConfig = {
        log: function () {},
        onError: function (err) {
            console.error(err);
        },
        confirm: function (message, onConfirm, onCancel) {
            if (typeof window !== "undefined" && window.confirm(message)) {
                onConfirm();
            } else if (onCancel) {
                onCancel();
            }
        },
        /** @type {((context: object, onConfirm: Function, onCancel?: Function) => void)|null} */
        deleteConfirm: null,
        serializeForm: defaultSerializeForm,
        /** @type {Record<string, Function|object>|null} name → wrapper fn or field type plugin */
        customInputTypes: null,
        /** @deprecated use customInputTypes */
        fieldTypes: null,
        /** @type {typeof globalThis.KViews|null} Set via configure or use window.KViews */
        kviews: null,
        /** Default delay (ms) before filter submit; 0 = immediate. Applies to the resolved filter-submit event. */
        filterDebounceMs: 300,
        /** { get(key), set(key, value|null) } — null uses localStorage */
        preferencesStorage: null,
    };

    CT._config = Object.assign({}, defaultConfig);

    /**
     * @param {Object} overrides
     * @param {Function} [overrides.log]
     * @param {Function} [overrides.onError]
     * @param {Function} [overrides.confirm] (message, onConfirm, onCancel?)
     * @param {Function} [overrides.deleteConfirm] (context, onConfirm, onCancel?) — row delete UX
     * @param {Function} [overrides.serializeForm] (form, columns?)
     * @param {Object} [overrides.customInputTypes] map of name → wrapper fn or field type plugin
     * @param {Object} [overrides.fieldTypes] deprecated alias of customInputTypes
     * @param {Object} [overrides.kviews] KViews module (createCollectionInstance)
     * @param {number} [overrides.filterDebounceMs] default filter submit debounce (ms); 0 = off
     */
    CT.configure = function (overrides) {
        if (overrides && typeof overrides === "object") {
            Object.assign(CT._config, overrides);
        }
        if (typeof CT._syncCustomInputTypes === "function") {
            CT._syncCustomInputTypes();
        }
        return CT;
    };

    CT.log = function () {
        CT._config.log.apply(null, arguments);
    };

    CT.onError = function (err) {
        return CT._config.onError(err);
    };

    CT.confirm = function (message, onConfirm, onCancel) {
        return CT._config.confirm(message, onConfirm, onCancel);
    };

    CT.DEFAULT_DELETE_CONFIRM_MESSAGE = "Delete this record?";

    CT._defaultDeleteConfirm = function (context, onConfirm, onCancel) {
        CT.confirm(CT.DEFAULT_DELETE_CONFIRM_MESSAGE, onConfirm, onCancel);
    };

    /**
     * Ask the host to confirm row delete. Per-table `options.deleteConfirm` wins over configure.
     * @param {{ item: object, view: object, options?: object }} context
     * @param {() => void} onConfirm run delete (e.g. item.delete())
     * @param {() => void} [onCancel]
     */
    CT.runDeleteConfirm = function (context, onConfirm, onCancel) {
        const perTable =
            context.options && typeof context.options.deleteConfirm === "function"
                ? context.options.deleteConfirm
                : null;
        const configured =
            typeof CT._config.deleteConfirm === "function"
                ? CT._config.deleteConfirm
                : null;
        const fn = perTable || configured || CT._defaultDeleteConfirm;
        return fn(context, onConfirm, onCancel);
    };

    CT.serializeForm = function (form, columns) {
        return CT._config.serializeForm(form, columns);
    };

    /**
     * Resolve KViews from init override, configure({ kviews }), or window.KViews.
     * @param {Object} [override] per-init kviews (opts.kviews)
     * @returns {Object|null}
     */
    CT.getKViews = function (override) {
        const candidates = [override, CT._config.kviews];
        for (let i = 0; i < candidates.length; i++) {
            const kv = candidates[i];
            if (kv && typeof kv.createCollectionInstance === "function") {
                return kv;
            }
        }
        const root = typeof window !== "undefined"
            ? window
            : (typeof globalThis !== "undefined" ? globalThis : {});
        const globalKv = root.KViews;
        if (globalKv && typeof globalKv.createCollectionInstance === "function") {
            return globalKv;
        }
        return null;
    };

    CT.KVIEWS_MISSING_MSG =
        "KGrid requires KViews: install peer @logimaxx/kviews, load it before kgrid.js " +
        "(window.KViews), or call KGrid.configure({ kviews: KViews }). " +
        "You can also pass kviews in table options: KGrid.init(host, { kviews, ... }).";
})(window.KGrid = window.KGrid || {});


/* --- constants.js --- */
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


/* --- config.js --- */
(function (CT) {
    /** Plain object (not array / null) — realm-safe vs `constructor === Object`. */
    CT.isPlainObject = function (value) {
        return value != null && typeof value === "object" && !Array.isArray(value);
    };

    CT.setDefaultValues = function (proto, col) {
        const newCol = { ...(proto || {}) };
        Object.keys(col || {}).forEach((key) => {
            if (CT.isPlainObject(col[key]) && CT.isPlainObject(newCol[key])) {
                newCol[key] = CT.setDefaultValues(newCol[key], col[key]);
                return;
            }
            if (CT.isPlainObject(col[key]) && newCol[key] == null) {
                newCol[key] = CT.setDefaultValues({}, col[key]);
                return;
            }
            newCol[key] = col[key];
        });
        return newCol;
    };

    /**
     * Normalize a column: expand `input` shorthand, merge proto, ensure events[].
     * @param {Object} col raw column from table options
     * @returns {Object}
     */
    CT.normalizeColumnConfig = function (col) {
        let partial = col && typeof col === "object" ? { ...col } : {};
        if (CT.isPlainObject(partial.input)) {
            const shared = { ...partial.input };
            delete partial.input;
            partial.insert = CT.setDefaultValues(shared, partial.insert || {});
            partial.update = CT.setDefaultValues(shared, partial.update || {});
        }
        const merged = CT.setDefaultValues(CT.protoColumnConfig, partial);
        if (merged.class == null && merged.columnClass) {
            merged.class = merged.columnClass;
        }
        if (
            merged.update &&
            merged.update.type === "displayonly" &&
            !merged.update.template &&
            merged.display &&
            merged.display.template
        ) {
            merged.update.template = merged.display.template;
        }
        ["display", "insert", "update"].forEach((mode) => {
            if (!merged[mode] || typeof merged[mode] !== "object") {
                return;
            }
            if (!Array.isArray(merged[mode].events)) {
                merged[mode].events = [];
            }
        });
        return merged;
    };

    const ON_DUPLICATE_ACTIONS = ["error", "ignore", "update"];
    const ON_DUPLICATE_OPS = ["set", "add", "sub"];

    function onDuplicateField(name, op) {
        const field = String(name || "").trim();
        const operator = op == null || op === "" ? "set" : String(op).trim();
        if (!/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$/.test(field)) {
            throw new Error("Invalid onDuplicate field: " + name);
        }
        if (ON_DUPLICATE_OPS.indexOf(operator) === -1) {
            throw new Error("Invalid onDuplicate operator '" + operator + "' on field '" + field + "'");
        }
        return { name: field, op: operator };
    }

    function onDuplicateToken(token) {
        const raw = String(token || "").trim();
        const colon = raw.lastIndexOf(":");
        if (colon === -1) {
            return onDuplicateField(raw, "set");
        }
        return onDuplicateField(raw.slice(0, colon), raw.slice(colon + 1));
    }

    /**
     * Query params for dbAPI `onduplicate` / `update` (field, field:add, field:sub).
     * @param {string|{action?: string, onduplicate?: string, fields?: object|string|string[]}|null} spec
     * @returns {{onduplicate: string, update?: string}|null}
     */
    CT.onDuplicateParams = function (spec) {
        if (spec == null || spec === false) {
            return null;
        }
        let action;
        let fields;
        if (typeof spec === "string") {
            action = spec.trim();
        } else if (CT.isPlainObject(spec)) {
            action = String(spec.action || spec.onduplicate || "").trim();
            fields = spec.fields != null ? spec.fields : spec.update;
        } else {
            throw new Error("onDuplicate must be a string or an object");
        }
        if (ON_DUPLICATE_ACTIONS.indexOf(action) === -1) {
            throw new Error("Invalid onDuplicate action: " + action);
        }
        const params = { onduplicate: action };
        if (action !== "update") {
            return params;
        }
        const list = [];
        const seen = {};
        const push = function (entry) {
            if (seen[entry.name]) {
                throw new Error("onDuplicate field '" + entry.name + "' is listed more than once");
            }
            seen[entry.name] = true;
            list.push(entry.op === "set" ? entry.name : entry.name + ":" + entry.op);
        };
        if (typeof fields === "string") {
            fields.split(",").forEach(function (token) {
                if (token.trim()) push(onDuplicateToken(token));
            });
        } else if (Array.isArray(fields)) {
            fields.forEach(function (token) {
                push(onDuplicateToken(token));
            });
        } else if (CT.isPlainObject(fields)) {
            Object.keys(fields).forEach(function (name) {
                push(onDuplicateField(name, fields[name]));
            });
        } else if (fields != null) {
            throw new Error("onDuplicate fields must be an object, array, or string");
        }
        if (!list.length) {
            throw new Error("onDuplicate action 'update' requires fields");
        }
        params.update = list.join(",");
        return params;
    };

    /**
     * Copy a collection URL and set onduplicate/update for the insert POST only.
     * Existing query params are kept. A previous onduplicate/update pair is replaced.
     * @param {string} url
     * @param {string|object|null} spec
     * @returns {string}
     */
    CT.applyOnDuplicateToUrl = function (url, spec) {
        const extra = CT.onDuplicateParams(spec);
        if (!extra || !url) {
            return url;
        }
        const hashAt = url.indexOf("#");
        const hash = hashAt >= 0 ? url.slice(hashAt) : "";
        const bare = hashAt >= 0 ? url.slice(0, hashAt) : url;
        const qAt = bare.indexOf("?");
        const path = qAt >= 0 ? bare.slice(0, qAt) : bare;
        const pairs = [];
        if (qAt >= 0) {
            bare.slice(qAt + 1).split("&").forEach(function (part) {
                if (!part) return;
                const eq = part.indexOf("=");
                const key = decodeURIComponent(eq >= 0 ? part.slice(0, eq) : part);
                if (key === "onduplicate" || key === "update") return;
                pairs.push(part);
            });
        }
        Object.keys(extra).forEach(function (key) {
            pairs.push(encodeURIComponent(key) + "=" + encodeURIComponent(extra[key]));
        });
        return path + (pairs.length ? "?" + pairs.join("&") : "") + hash;
    };
})(window.KGrid);


/* --- dom.js --- */
(function (CT) {
    /**
     * Normalize init host: native DOM element or jQuery collection.
     * @param {Element|JQuery} host
     * @returns {JQuery}
     */
    CT.resolveHostElement = function (host) {
        if (host == null) {
            throw new TypeError("KGrid.init(host, opts): host is required");
        }
        if (typeof host === "object" && host.jquery) {
            if (!host.length) {
                throw new Error("KGrid.init(host, opts): empty jQuery selection");
            }
            return host;
        }
        if (
            typeof host === "object" &&
            host.nodeType === 1 &&
            typeof host.nodeName === "string"
        ) {
            return $(host);
        }
        throw new TypeError(
            "KGrid.init(host, opts): host must be a DOM Element or jQuery object"
        );
    };

    CT.uuid = function () {
        return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    };

    /** CSS width for a visible column from `attrs.width` (px if numeric). */
    CT.columnWidthCss = function (col) {
        if (!col || !col.attrs) {
            return null;
        }
        const w = col.attrs.width;
        if (w == null || w === "") {
            return null;
        }
        if (typeof w === "number" || /^\d+(\.\d+)?$/.test(String(w))) {
            return String(w) + "px";
        }
        return String(w);
    };

    /** Copy `col.attrs` onto a cell, except layout `width` (that belongs on `<col>`). */
    CT.applyColumnDomAttrs = function ($el, col) {
        const attrs = col && col.attrs && typeof col.attrs === "object" ? col.attrs : null;
        if (!attrs) {
            return $el;
        }
        Object.keys(attrs).forEach(function (attr) {
            if (attr === "width") {
                return;
            }
            $el.attr(attr, attrs[attr]);
        });
        return $el;
    };

    /**
     * Columns that occupy a table-layout slot (named, not schema-hidden, not user-hidden).
     * `display:none` cells do not participate, so colgroup must list only these.
     */
    CT.layoutVisibleColumns = function (columns) {
        return (columns || []).filter(function (col) {
            return col && col.name && !col.hidden && !col.userHidden;
        });
    };

    /** Header/body/footer participating column count (visible data + optional actions). */
    CT.participatingColumnCount = function (columns, hasActions) {
        return CT.layoutVisibleColumns(columns).length + (hasActions ? 1 : 0);
    };

    /**
     * Sync <colgroup> for `table-layout: fixed`.
     * One `<col>` per participating data column, then optional row-actions.
     * Never emit a col for user-hidden fields: `display:none` cells skip a slot,
     * so a leftover col (even width 0) remaps every following cell onto the wrong width.
     * @param {JQuery} $table
     * @param {number} dataColumnCount participating data columns (no row-actions)
     * @param {boolean} hasActions
     * @param {Object} [options] table options (for action column width)
     * @param {Array} [layoutColumns] column objects in display order; userHidden entries are skipped
     */
    CT.syncActionColumnColgroup = function ($table, dataColumnCount, hasActions, options, layoutColumns) {
        let $colgroup = $table.children("colgroup.kgrid-colgroup");
        if (!$colgroup.length) {
            $colgroup = $("<colgroup>").addClass("kgrid-colgroup").prependTo($table);
        }
        $colgroup.empty();
        const named = Array.isArray(layoutColumns) ? layoutColumns : null;
        let emitted = 0;
        if (named && named.length) {
            named.forEach(function (col) {
                if (col && col.userHidden) {
                    return;
                }
                const $col = $("<col>");
                if (col && col.name) {
                    $col.attr("data-name", col.name);
                }
                const cssW = CT.columnWidthCss(col);
                if (cssW) {
                    $col.css("width", cssW);
                }
                $colgroup.append($col);
                emitted += 1;
            });
        } else {
            for (let i = 0; i < dataColumnCount; i++) {
                $colgroup.append($("<col>"));
                emitted += 1;
            }
        }
        if (hasActions) {
            $colgroup.append(
                $("<col>")
                    .addClass("kgrid-row-actions-col")
                    .css("width", CT.actionColumnWidth(options))
            );
        }
        return emitted;
    };

    CT.syncSpanningCells = function ($table, span) {
        if (!$table || !$table.length || !span) {
            return;
        }
        $table.find(".paging-footer td, .no-data-tbody td").attr("colspan", span);
    };

    /**
     * Place a hidden <form> anchor on a table row template.
     * Row controls use form="id" (cannot wrap <tr> in one <form>).
     */
    CT.anchorRowForm = function ($form, $row) {
        if (!$form || !$form.length || !$row || !$row.length) {
            return $form;
        }
        $form.attr("hidden", "hidden").attr("aria-hidden", "true");
        const $firstTd = $row.children("td").first();
        if ($firstTd.length) {
            $form.prependTo($firstTd);
        }
        return $form;
    };

    /** Field in filter row (associated via form="" on control, not nested inside <form>). */
    CT.filterFormField = function (formEl, name) {
        const $fields = CT.filterFormFields(formEl, name);
        return $fields.length ? $fields.eq(0) : $();
    };

    /** Every control with this name. Two date-range bounds share a name and differ by operator. */
    CT.filterFormFields = function (formEl, name) {
        if (!formEl || !name) {
            return $();
        }
        const list = [];
        const els = formEl.elements;
        if (els) {
            for (let i = 0; i < els.length; i++) {
                if (els[i] && els[i].name === name) {
                    list.push(els[i]);
                }
            }
        }
        if (!list.length && formEl.id) {
            const nodes = document.querySelectorAll(
                '[form="' + formEl.id + '"][name="' + name + '"]'
            );
            for (let i = 0; i < nodes.length; i++) {
                list.push(nodes[i]);
            }
        }
        return $(list);
    };

    /** Resolved CSS class for a column (`class` or alias `columnClass`). */
    CT.columnClassName = function (col) {
        if (!col) {
            return null;
        }
        const cls = col.class != null && col.class !== "" ? col.class : col.columnClass;
        return cls != null && cls !== "" ? String(cls) : null;
    };

    /** Add column class + data-name to a header/cell element. */
    CT.applyColumnCellMeta = function ($el, col) {
        if (!$el || !$el.length || !col) {
            return $el;
        }
        if (col.name) {
            $el.attr("data-name", col.name);
        }
        const cls = CT.columnClassName(col);
        if (cls) {
            $el.addClass(cls);
        }
        $el.toggleClass("kgrid-user-hidden", !!col.userHidden);
        return $el;
    };
})(window.KGrid);


/* --- row-actions.js --- */
/**
 * Declarative row actions: menu items (delete/clone/custom) + auto save/cancel from features.update.
 */
(function (CT) {
    CT.BUILTIN_ROW_ACTIONS = {
        clone: {
            action: "clone",
            icon: "fa-regular fa-copy",
            label: "Clone",
            title: "Clone item",
            when: "idle",
            btnClass: "btn btn-sm btn-outline-secondary clone-item",
            groupClass: "clone-item-grp",
        },
        delete: {
            action: "delete",
            icon: "fas fa-trash",
            label: "Delete",
            title: "Delete item",
            when: "idle",
            btnClass: "btn btn-sm btn-danger delete-item",
            groupClass: "delete-item-grp",
        },
        save: {
            action: "save",
            icon: "fas fa-save",
            label: "Save",
            title: "Save item",
            when: "editing",
            btnClass: "btn btn-sm btn-success save-item",
            groupClass: "edit-item-grp",
        },
        cancel: {
            action: "cancel",
            icon: "fas fa-undo",
            label: "Cancel",
            title: "Cancel edit",
            when: "editing",
            btnClass: "btn btn-sm btn-secondary cancel-edit",
            groupClass: "edit-item-grp",
        },
    };

    function warn(msg) {
        if (typeof console !== "undefined" && typeof console.warn === "function") {
            console.warn(msg);
        }
    }

    function resolveHandler(name, handlers, options) {
        if (!name || typeof name !== "string") {
            return null;
        }
        const fn =
            (handlers && handlers[name]) ||
            (options.functions && options.functions[name]);
        return typeof fn === "function" ? fn : null;
    }

    /**
     * Merge a raw item with builtin defaults (or treat as custom).
     * @param {Object} raw
     * @param {Object} [handlers]
     * @param {Object} options
     * @returns {Object|null}
     */
    CT.normalizeRowActionItem = function (raw, handlers, options) {
        if (!raw || typeof raw !== "object") {
            return null;
        }
        const action = raw.action;
        if (action === "save" || action === "cancel") {
            warn(
                "KGrid: rowActions items should not list '" +
                    action +
                    "' — it is added automatically when features.update is true"
            );
            return null;
        }
        let base = {};
        if (action && CT.BUILTIN_ROW_ACTIONS[action]) {
            base = { ...CT.BUILTIN_ROW_ACTIONS[action] };
        } else if (!raw.id) {
            warn("KGrid: custom rowAction requires id: " + JSON.stringify(raw));
            return null;
        } else {
            base = {
                id: raw.id,
                when: "idle",
                btnClass: "btn btn-sm btn-outline-secondary",
                groupClass: "kgrid-custom-action-grp",
            };
        }

        const item = { ...base, ...raw };
        if (action && CT.BUILTIN_ROW_ACTIONS[action]) {
            item.action = action;
        }
        if (!item.when) {
            item.when = item.action ? base.when || "idle" : "idle";
        }
        if (!item.title && item.label) {
            item.title = item.label;
        }
        if (!item.label && item.title) {
            item.label = item.title;
        }
        if (typeof item.callback === "string") {
            const fn = resolveHandler(item.callback, handlers, options);
            if (!fn) {
                throw new Error(
                    "rowAction callback " + item.callback + " not found or is not a function"
                );
            }
            item.callback = fn;
        }
        if (item.id && typeof item.callback !== "function" && !item.action) {
            throw new Error("Custom rowAction '" + item.id + "' requires a callback");
        }
        return item;
    };

    /**
     * Whether a row action should show for this record.
     * `visible` omitted → always (view/edit CSS still applies).
     * Object → every key must equal that attribute (array = any of those values).
     * Function → `visible(item)`.
     * @param {Object} record KViews item
     * @param {Object|Function|null|undefined} visible
     * @returns {boolean}
     */
    CT.rowActionVisible = function (record, visible) {
        if (visible == null) {
            return true;
        }
        if (typeof visible === "function") {
            return !!visible(record);
        }
        if (!visible || typeof visible !== "object" || Array.isArray(visible)) {
            return true;
        }
        const attrs = (record && record.attributes) || {};
        return Object.keys(visible).every(function (key) {
            const expected = visible[key];
            const actual = attrs[key];
            if (Array.isArray(expected)) {
                return expected.some(function (value) {
                    return String(actual ?? "") === String(value);
                });
            }
            return String(actual ?? "") === String(expected);
        });
    };

    /**
     * Resolve and cache rowActions on options.
     * @param {Object} options
     * @param {Object} [handlers]
     * @returns {{ display: string, menuItems: Object[], editingItems: Object[] }}
     */
    CT.resolveRowActions = function (options, handlers) {
        if (options && options._resolvedRowActions && arguments.length < 2) {
            return options._resolvedRowActions;
        }
        const f = (options && options.features) || {};
        let display = "buttons";
        let rawItems = [];

        if (options && options.rowActions != null) {
            const ra = options.rowActions;
            if (Array.isArray(ra)) {
                rawItems = ra;
            } else if (CT.isPlainObject(ra)) {
                display = ra.display === "dropdown" ? "dropdown" : "buttons";
                rawItems = Array.isArray(ra.items) ? ra.items : [];
            }
            if (f.delete || f.clone) {
                warn(
                    "KGrid: features.delete / features.clone are ignored when rowActions is set"
                );
            }
        } else {
            if (f.clone) {
                rawItems.push({ action: "clone" });
            }
            if (f.delete) {
                rawItems.push({ action: "delete" });
            }
        }

        const menuItems = [];
        rawItems.forEach(function (raw) {
            const item = CT.normalizeRowActionItem(raw, handlers, options || {});
            if (item) {
                menuItems.push(item);
            }
        });

        const editingItems = [];
        if (f.update) {
            editingItems.push({ ...CT.BUILTIN_ROW_ACTIONS.save });
            editingItems.push({ ...CT.BUILTIN_ROW_ACTIONS.cancel });
        }

        const resolved = { display: display, menuItems: menuItems, editingItems: editingItems };
        if (options) {
            options._resolvedRowActions = resolved;
        }
        return resolved;
    };

    /**
     * Whether the table needs a trailing row-actions column.
     * @param {Object} options
     * @returns {boolean}
     */
    CT.hasActionColumn = function (options) {
        const f = options && options.features;
        if (f && (f.create || f.columnChooser || f.csvExport)) {
            return true;
        }
        const ra = CT.resolveRowActions(options);
        return ra.menuItems.length > 0 || ra.editingItems.length > 0;
    };

    /**
     * Compact width for the row-actions column under table-layout:fixed.
     * @param {Object} [options]
     * @returns {string} CSS width
     */
    CT.actionColumnWidth = function (options) {
        const ra = CT.resolveRowActions(options);
        const f = (options && options.features) || {};
        const editing = ra.editingItems.length;
        const insert = f.create ? 1 : 0;
        let idle;
        if (ra.display === "dropdown" && ra.menuItems.length > 0) {
            idle = 1;
        } else {
            idle = ra.menuItems.filter(function (it) {
                return it.when !== "editing";
            }).length;
        }
        const n = Math.max(idle, editing, insert, 1);
        return (2.5 * n + 0.75).toFixed(2) + "rem";
    };

    CT.closeRowActionDropdowns = function ($exceptMenu) {
        $(".kgrid-row-actions-menu").each(function () {
            const $wrap = $(this);
            const $menu = $wrap.children(".dropdown-menu");
            if ($exceptMenu && $menu[0] === $exceptMenu[0]) {
                return;
            }
            $menu.removeClass("show").css({ top: "", left: "", right: "", position: "" });
            $wrap.children(".kgrid-actions-dropdown-toggle").attr("aria-expanded", "false").removeClass("show");
        });
    };

    /**
     * Wire row-action kebab menus. Uses a small jQuery toggle (not Bootstrap Dropdown)
     * so we do not depend on data-api / popperConfig quirks; menu is position:fixed while open.
     * @param {JQuery} $root
     */
    CT.mountRowActionDropdowns = function ($root) {
        if (!$root || !$root.length) {
            return;
        }
        if (!CT._rowActionsDropdownDocBound) {
            CT._rowActionsDropdownDocBound = true;
            $(document)
                .on("click.kgridRowActions", function () {
                    CT.closeRowActionDropdowns();
                })
                .on("keydown.kgridRowActions", function (e) {
                    if (e.key === "Escape") {
                        CT.closeRowActionDropdowns();
                    }
                });
        }
        $root.find(".kgrid-row-actions-menu > .kgrid-actions-dropdown-toggle").each(function () {
            const toggle = this;
            const $toggle = $(toggle);
            const $wrap = $toggle.parent(".kgrid-row-actions-menu");
            const $menu = $wrap.children(".dropdown-menu");
            $toggle.off("click.kgridRowActions").on("click.kgridRowActions", function (event) {
                event.preventDefault();
                event.stopPropagation();
                const willOpen = !$menu.hasClass("show");
                CT.closeRowActionDropdowns();
                if (!willOpen) {
                    return;
                }
                const rect = toggle.getBoundingClientRect();
                $menu.addClass("show").css({
                    position: "fixed",
                    top: Math.round(rect.bottom + 2) + "px",
                    left: "auto",
                    right: Math.round(window.innerWidth - rect.right) + "px",
                    zIndex: 1055,
                });
                $toggle.addClass("show").attr("aria-expanded", "true");
            });
            $menu.off("click.kgridRowActions").on("click.kgridRowActions", function (event) {
                event.stopPropagation();
            });
            $menu.find(".dropdown-item").off("click.kgridRowActionsClose").on("click.kgridRowActionsClose", function () {
                // Close after the action click handlers (same tick is fine).
                setTimeout(function () {
                    CT.closeRowActionDropdowns();
                }, 0);
            });
        });
    };

    function iconHtml(icon) {
        if (!icon) {
            return "";
        }
        return "<i class='" + icon + "'></i>";
    }

    function appendButton($parent, item, dataRowFormId) {
        const $btn = $("<button>")
            .addClass(item.btnClass || "btn btn-sm btn-outline-secondary")
            .attr("type", item.action === "save" ? "submit" : "button")
            .attr("title", item.title || item.label || "");
        if (item.class) {
            $btn.addClass(item.class);
        }
        if (item.action === "save" || item.action === "cancel") {
            $btn.attr("name", item.action === "save" ? "save" : "cancel");
            if (dataRowFormId) {
                $btn.attr("form", dataRowFormId);
            }
        }
        if (item.action === "cancel") {
            $btn.attr(
                "onclick",
                "$(this).parents('[data-type=item]').data().instance.loadFromRemote()"
            );
        }
        if (item.id) {
            $btn.attr("data-kgrid-action", item.id);
        }
        if (item.action) {
            $btn.attr("data-kgrid-builtin", item.action);
        }
        if (item.icon) {
            $btn.html(iconHtml(item.icon));
            if (item.showLabel && item.label) {
                $btn.append(document.createTextNode(" " + item.label));
            }
        } else if (item.label) {
            $btn.text(item.label);
        }
        $btn.appendTo($parent);
        return $btn;
    }

    function markActionHost($host, item, menuItems) {
        const index = menuItems.indexOf(item);
        if (index < 0) {
            return;
        }
        $host.attr("data-kgrid-action-index", String(index));
        if (item.visible != null) {
            // Hidden until the row record is applied (see applyRowActionVisibility).
            $host.addClass("kgrid-action-conditional kgrid-action-off");
        }
    }

    /**
     * Show or hide row actions that declare `visible`, for one rendered record.
     * @param {JQuery} $root data row
     * @param {Object} record
     * @param {Object[]} menuItems
     */
    CT.applyRowActionVisibility = function ($root, record, menuItems) {
        if (!$root || !$root.length || !menuItems) {
            return;
        }
        menuItems.forEach(function (action, index) {
            if (!action || action.visible == null) {
                return;
            }
            const show = CT.rowActionVisible(record, action.visible);
            $root
                .find('[data-kgrid-action-index="' + index + '"]')
                .toggleClass("kgrid-action-off", !show);
        });
    };

    /** Minimal escape for button text (labels). */
    CT.escapeHtml = CT.escapeHtml || function (str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    };

    /**
     * Fill .kgrid-row-actions cell for a data row template.
     * @param {JQuery} $buttonColumn
     * @param {Object} options
     * @param {string|null} dataRowFormId
     */
    CT.renderRowActions = function ($buttonColumn, options, dataRowFormId) {
        const ra = CT.resolveRowActions(options);
        const idleItems = ra.menuItems.filter(function (it) {
            return it.when !== "editing";
        });
        const editingExtras = ra.menuItems.filter(function (it) {
            return it.when === "editing";
        });

        if (ra.display === "dropdown" && idleItems.length > 0) {
            const $menuWrap = $("<div>")
                .addClass("btn-group kgrid-row-actions-menu")
                .appendTo($buttonColumn);
            $("<button>")
                .addClass("btn btn-sm btn-outline-secondary dropdown-toggle kgrid-actions-dropdown-toggle")
                .attr({
                    type: "button",
                    "aria-expanded": "false",
                    title: "Actions",
                })
                .html("<i class='fas fa-ellipsis-v'></i>")
                .appendTo($menuWrap);
            const $menu = $("<ul>")
                .addClass("dropdown-menu dropdown-menu-end")
                .appendTo($menuWrap);
            idleItems.forEach(function (item) {
                const $li = $("<li>").appendTo($menu);
                markActionHost($li, item, ra.menuItems);
                const $a = $("<button>")
                    .addClass("dropdown-item")
                    .attr("type", "button")
                    .appendTo($li);
                if (item.action === "clone") {
                    $a.addClass("clone-item");
                } else if (item.action === "delete") {
                    $a.addClass("delete-item text-danger");
                }
                if (item.id) {
                    $a.attr("data-kgrid-action", item.id);
                }
                if (item.action) {
                    $a.attr("data-kgrid-builtin", item.action);
                }
                if (item.class) {
                    $a.addClass(item.class);
                }
                if (item.btnClass && !item.action) {
                    // Custom items may pass btnClass meant for button mode; keep danger etc. as text color hints.
                    if (/\bbtn-danger\b|\btext-danger\b|\boutline-danger\b/.test(item.btnClass)) {
                        $a.addClass("text-danger");
                    }
                }
                const label = item.label || item.title || item.action || item.id;
                if (item.icon) {
                    $a.html(iconHtml(item.icon) + " " + CT.escapeHtml(label));
                } else {
                    $a.text(label);
                }
            });
        } else {
            // span (not div): stay on one horizontal line with sibling actions
            idleItems.forEach(function (item) {
                const $grp = $("<span>")
                    .addClass(item.groupClass || "btn-group kgrid-custom-action-grp")
                    .appendTo($buttonColumn);
                if (item.when === "always") {
                    $grp.addClass("kgrid-action-always");
                }
                markActionHost($grp, item, ra.menuItems);
                appendButton($grp, item, dataRowFormId);
            });
        }

        const editingAll = ra.editingItems.concat(editingExtras);
        if (editingAll.length) {
            const $grp = $("<span>").addClass("btn-group edit-item-grp").appendTo($buttonColumn);
            editingAll.forEach(function (item) {
                appendButton($grp, item, dataRowFormId);
            });
        }
    };
})(window.KGrid);


/* --- table-shell.js --- */
/**
 * Build the KGrid table DOM skeleton (self-contained; no external HTML file).
 *
 * Edit TABLE_SHELL_TEMPLATE below to change markup. Dynamic slots:
 *   {{EMPTY_ROW_MESSAGE}}  — text in .no-data-tbody
 *   {{PAGES_DATA_PAGESIZE}} — value for .pages data-pagesize
 *   {{PAGE_SIZE_OPTIONS}}  — <option> elements for .pagesize
 *   {{PAGING_FOOTER_LABEL}} — text after page-size select
 */
(function (CT) {
    CT.DEFAULT_EMPTY_ROW_MESSAGE = "No records match your search.";

    /**
     * Static table skeleton (one sortable header cell template; labels.js clones it per column).
     * @type {string}
     */
    CT.TABLE_SHELL_TEMPLATE = `
<table class="custom-table" style="table-layout: fixed;">
  <thead class="thead-labels">
    <tr>
      <th class="align-top">
        <a class="sort" data-sortfld="" style="cursor: pointer;">
          <span class="column-label"></span>
          <i class="fas fa-sort-up sort-up" style="display: none"></i>
          <i class="fas fa-sort-down sort-down" style="display: none"></i>
          <i class="fas fa-sort sort-default"></i>
        </a>
      </th>
    </tr>
  </thead>
  <thead class="thead-filters"></thead>
  <tbody class="before-main-tbody"></tbody>
  <tbody class="main-tbody"></tbody>
  <tbody class="after-main-tbody"></tbody>
  <tbody class="no-data-tbody">
    <tr><td>{{EMPTY_ROW_MESSAGE}}</td></tr>
  </tbody>
  <tfoot class="paging-footer">
    <tr>
      <td>
        <div class="btn-group pages" data-pagesize="{{PAGES_DATA_PAGESIZE}}">
          <button type="button" name="first" class="btn btn-sm btn-outline-secondary">&lt;&lt;</button>
          <button type="button" name="prev" class="btn btn-sm btn-outline-secondary">&lt;</button>
          <button type="button" name="page" class="btn btn-sm btn-outline-secondary">1</button>
          <button type="button" name="next" class="btn btn-sm btn-outline-secondary">&gt;</button>
          <button type="button" name="last" class="btn btn-sm btn-outline-secondary">&gt;&gt;</button>
        </div>
        <select class="pagesize">
{{PAGE_SIZE_OPTIONS}}
        </select>
        {{PAGING_FOOTER_LABEL}} <span class="totalrecscount"></span>
      </td>
    </tr>
  </tfoot>
</table>`.trim();

    CT._escapeTableShellText = function (text) {
        return String(text)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    };

    CT._renderPageSizeOptions = function (pageSizes, defaultSize) {
        return pageSizes
            .map((size) => {
                const value = String(size);
                const selected = value === String(defaultSize) ? " selected" : "";
                return `          <option value="${value}"${selected}>${value}</option>`;
            })
            .join("\n");
    };

    /**
     * Fill template placeholders from table options.
     * @param {Object} options
     * @param {string} [template]
     * @returns {string}
     */
    CT.renderTableShellHtml = function (options, template) {
        const pageSizes = Array.isArray(options.pagingPageSizes)
            ? options.pagingPageSizes
            : [10, 25, 50, 75];
        const defaultSize =
            options.pagingDefaultSize != null ? options.pagingDefaultSize : pageSizes[0];
        const emptyMsg = CT._escapeTableShellText(
            options.emptyRowMessage || CT.DEFAULT_EMPTY_ROW_MESSAGE
        );
        const pagingLabel = CT._escapeTableShellText(
            options.pagingFooterLabel || "records per page. Total"
        );

        return (template || CT.TABLE_SHELL_TEMPLATE)
            .replace(/\{\{EMPTY_ROW_MESSAGE\}\}/g, emptyMsg)
            .replace(/\{\{PAGES_DATA_PAGESIZE\}\}/g, String(defaultSize))
            .replace(
                /\{\{PAGE_SIZE_OPTIONS\}\}/g,
                CT._renderPageSizeOptions(pageSizes, defaultSize)
            )
            .replace(/\{\{PAGING_FOOTER_LABEL\}\}/g, pagingLabel);
    };

    /**
     * Create the table element (not yet attached to document).
     * @param {Object} options merged table options
     * @returns {JQuery} table.custom-table
     */
    CT.createTableShell = function (options) {
        const html = CT.renderTableShellHtml(options);
        const nodes = $.parseHTML(html, document, true);
        const $table = $(nodes).filter("table").first();
        if (!$table.length) {
            throw new Error("KGrid TABLE_SHELL_TEMPLATE must contain a root <table> element");
        }

        if (options.tableAttrs && CT.isPlainObject(options.tableAttrs)) {
            Object.keys(options.tableAttrs).forEach((att) => {
                if (att !== "class") {
                    $table.attr(att, options.tableAttrs[att]);
                }
            });
            if (typeof options.tableAttrs.class === "string" && options.tableAttrs.class) {
                $table.addClass(options.tableAttrs.class);
            }
        }

        return $table;
    };

    /**
     * Ensure host contains a KGrid table; build one if missing.
     * @param {JQuery} $host
     * @param {Object} options
     * @returns {JQuery} table element
     */
    CT.mountTableShell = function ($host, options) {
        const $existing = $host.find("table.custom-table, table").first();
        if ($existing.length) {
            return $existing;
        }

        const $shell = CT.getTableInteractionHost($host);
        if (!$shell.hasClass("custom-table-shell")) {
            $shell.addClass("custom-table-shell");
        }

        const $table = CT.createTableShell(options);
        $shell.append($table);
        return $table;
    };
})(window.KGrid);


/* --- field-types.js --- */
/**
 * Pluggable field types for filter / insert / update contexts.
 *
 *   KGrid.configure({ customInputTypes: { myType: { create, mount?, … } } })
 *   KGrid.registerFieldType(name, plugin)
 *   KGrid.inputType(mount, { element })  — simple widget helper
 *
 * Plugin shape:
 *   create({ mode, col, config }) — required; returns { $input, skipValueAttr?, filterEvents? }
 *   filterEvents? — jQuery event names for filter submit (e.g. "change", "input"); false = none (use bindFilterSubmit)
 *   filterDebounceMs? — override configure/filter.debounceMs for this type
 *   mount?, validate?, bindFilterSubmit? — extra widget-specific filter events
 */
(function (CT) {
    CT._fieldTypes = Object.create(null);
    CT._configuredCustomInputTypeNames = [];

    CT.registerFieldType = function (name, plugin, options) {
        if (!name || typeof name !== "string") {
            throw new TypeError("registerFieldType(name, plugin): name must be a string");
        }
        if (!plugin || typeof plugin.create !== "function") {
            throw new TypeError("registerFieldType(" + name + "): plugin.create is required");
        }
        if (CT._fieldTypes[name] && !(options && options.overwrite)) {
            throw new Error("Field type already registered: " + name);
        }
        CT._fieldTypes[name] = Object.assign({ name }, plugin);
        return CT;
    };

    CT.unregisterFieldType = function (name) {
        if (name && CT._fieldTypes[name]) {
            delete CT._fieldTypes[name];
        }
        return CT;
    };

    CT.getFieldType = function (name) {
        return name ? CT._fieldTypes[name] || null : null;
    };

    CT.listFieldTypes = function () {
        return Object.keys(CT._fieldTypes);
    };

    CT.createFieldInput = function ({ mode, col, config }) {
        const type = config.type ?? "text";
        const plugin = CT.getFieldType(type);
        if (!plugin) {
            return null;
        }
        if (typeof plugin.validate === "function") {
            plugin.validate(config, mode, col);
        }
        const result = plugin.create({ mode, col, config });
        if (!result || !result.$input || !result.$input.length) {
            throw new Error("Field type \"" + type + "\" create() must return { $input: jQuery }");
        }
        result.$input.attr("data-type", type);
        return result;
    };

    CT.mountField = function (opts) {
        const type = opts.config?.type ?? opts.type;
        const plugin = CT.getFieldType(type);
        if (!plugin || typeof plugin.mount !== "function") {
            return;
        }
        plugin.mount(opts);
    };

    /**
     * Which DOM events on a filter control should submit the hidden filter form.
     * Priority: create() return filterEvents → plugin.filterEvents → default ("change" for select, else "input").
     * @returns {string|null} jQuery event string, or null to skip (bindFilterSubmit only)
     */
    CT.resolveFilterEvents = function ({ plugin, $input, createResult }) {
        let events;
        if (createResult && Object.prototype.hasOwnProperty.call(createResult, "filterEvents")) {
            events = createResult.filterEvents;
        } else if (plugin && Object.prototype.hasOwnProperty.call(plugin, "filterEvents")) {
            events = plugin.filterEvents;
        }
        if (events === false || events === null) {
            return null;
        }
        if (typeof events === "string" && events.trim()) {
            return events.trim();
        }
        return $input.is("select") ? "change" : "input";
    };

    CT.normalizeFilterDebounceMs = function (value, fallback) {
        if (value === false) {
            return 0;
        }
        if (value === undefined) {
            return fallback;
        }
        if (value === null) {
            return fallback;
        }
        const n = Number(value);
        if (!Number.isFinite(n) || n < 0) {
            return 0;
        }
        return n;
    };

    /**
     * Resolve debounce delay: column filter.debounceMs → plugin.filterDebounceMs → configure.filterDebounceMs.
     */
    CT.resolveFilterDebounceMs = function ({ filterConfig, plugin }) {
        if (filterConfig && Object.prototype.hasOwnProperty.call(filterConfig, "debounceMs")) {
            // Note: protoColumnConfig.filter.debounceMs defaults to `null`.
            // Treat `null` as "not specified" so we can still fall back to plugin/global.
            if (filterConfig.debounceMs !== null) {
                return CT.normalizeFilterDebounceMs(filterConfig.debounceMs, 0);
            }
        }
        if (plugin && Object.prototype.hasOwnProperty.call(plugin, "filterDebounceMs")) {
            // Same semantics as column debounceMs: null means "unset".
            if (plugin.filterDebounceMs !== null) {
                return CT.normalizeFilterDebounceMs(plugin.filterDebounceMs, 0);
            }
        }
        return CT.normalizeFilterDebounceMs(CT._config.filterDebounceMs, 0);
    };

    /** Debounce filter submit events when debounceMs > 0. */
    CT.shouldDebounceFilterSubmit = function (events, debounceMs) {
        if (!debounceMs || debounceMs <= 0) {
            return false;
        }
        if (!events) {
            return false;
        }
        return true;
    };

    CT.bindFieldFilterSubmit = function (type, $input, onSubmit) {
        const plugin = CT.getFieldType(type);
        if (plugin && typeof plugin.bindFilterSubmit === "function") {
            plugin.bindFilterSubmit($input, onSubmit);
        }
    };

    CT.bindFilterInputEvents = function ({ type, $input, onSubmit, createResult, filterConfig }) {
        const plugin = type ? CT.getFieldType(type) : null;
        const events = CT.resolveFilterEvents({ plugin, $input, createResult });
        const debounceMs = CT.resolveFilterDebounceMs({ filterConfig, plugin });
        const handler = CT.wrapFilterSubmitHandler($input, onSubmit, events, debounceMs);
        if (events) {
            $input.on(events, handler);
        }
        CT.bindFieldFilterSubmit(type, $input, handler);
    };

    CT.isPluggableFieldType = function (type) {
        return !!CT.getFieldType(type);
    };

    /**
     * Simple custom type: fixed HTML element + your mount() to init a widget.
     * @param {( $input: JQuery, options: object, ctx: object) => void} mount
     * @param {{ element: string, formInputClass?: string, skipValueAttr?: boolean, filterEvents?, filterDebounceMs?, validate?, bindFilterSubmit? }} opts
     */
    CT.inputType = function (mount, opts) {
        if (typeof mount !== "function") {
            throw new TypeError("inputType(mount, opts): mount must be a function");
        }
        if (!opts || typeof opts.element !== "string") {
            throw new TypeError("inputType(mount, opts): opts.element is required (HTML string)");
        }
        return {
            filterEvents: opts.filterEvents,
            filterDebounceMs: opts.filterDebounceMs,
            validate: opts.validate,
            create({ mode }) {
                const $input = $(opts.element);
                if (opts.formInputClass && (mode === "insert" || mode === "update")) {
                    $input.addClass(opts.formInputClass);
                }
                return { $input, skipValueAttr: !!opts.skipValueAttr };
            },
            mount(ctx) {
                mount(ctx.$input, ctx.config?.options ?? ctx.config, ctx);
            },
            bindFilterSubmit: opts.bindFilterSubmit,
        };
    };

    CT._getCustomInputTypesConfig = function () {
        return CT._config.customInputTypes ?? CT._config.fieldTypes ?? null;
    };

    CT._syncCustomInputTypes = function () {
        const types = CT._getCustomInputTypesConfig();
        const activeNames =
            types && typeof types === "object"
                ? Object.keys(types).filter((name) => types[name] != null)
                : [];

        CT._configuredCustomInputTypeNames.forEach((name) => {
            if (!activeNames.includes(name)) {
                CT.unregisterFieldType(name);
            }
        });

        activeNames.forEach((name) => {
            const spec = types[name];
            if (!spec || typeof spec !== "object" || typeof spec.create !== "function") {
                if (typeof spec === "function") {
                    throw new Error(
                        "customInputTypes." +
                            name +
                            " is a function — use a plugin, e.g. KGrid.select2(fn) or KGrid.inputType(fn, { element: \"...\" })"
                    );
                }
                throw new TypeError("customInputTypes." + name + " must be a plugin with create()");
            }
            CT.registerFieldType(name, spec, { overwrite: true });
        });

        CT._configuredCustomInputTypeNames = activeNames.slice();
    };
})(window.KGrid);


/* --- field-types-builtins.js --- */
/**
 * Built-in field types with no external library dependency (plain HTML / jQuery DOM).
 */
(function (CT) {
    const MULTI_SELECT_VALUE_CLASS = "kgrid-multi-select-value";
    const MULTI_SELECT_SEP = ";";

    /**
     * Normalize multi_select values to a semicolon-joined string (dbAPI `><` / IN).
     * @param {*} value
     * @param {string} [sep]
     * @returns {string}
     */
    CT.normalizeMultiSelectValue = function (value, sep) {
        const separator = sep || MULTI_SELECT_SEP;
        if (value == null || value === "") {
            return "";
        }
        if (Array.isArray(value)) {
            return value
                .filter(function (v) {
                    return v != null && v !== "";
                })
                .map(String)
                .join(separator);
        }
        return String(value);
    };

    CT.parseMultiSelectValue = function (value, sep) {
        const str = CT.normalizeMultiSelectValue(value, sep);
        if (!str) {
            return [];
        }
        return str.split(sep || MULTI_SELECT_SEP).filter(Boolean);
    };

    (function installMultiSelectValHooks() {
        const prev = $.valHooks.hidden || {};
        $.valHooks.hidden = {
            get: function (elem) {
                if (elem && elem.classList && elem.classList.contains(MULTI_SELECT_VALUE_CLASS)) {
                    return elem.value;
                }
                return prev.get ? prev.get(elem) : undefined;
            },
            set: function (elem, value) {
                if (elem && elem.classList && elem.classList.contains(MULTI_SELECT_VALUE_CLASS)) {
                    const sep = $(elem).data("kgridMultiSep") || MULTI_SELECT_SEP;
                    elem.value = CT.normalizeMultiSelectValue(value, sep);
                    $(elem).triggerHandler("kgrid:multiselect:set");
                    return true;
                }
                return prev.set ? prev.set(elem, value) : undefined;
            },
        };
    })();

    function assertMultiSelectOptions(config, mode) {
        if (!Array.isArray(config.options)) {
            throw new Error(
                "multi_select requires an options array (" +
                    mode +
                    "): " +
                    JSON.stringify(config, null, 2)
            );
        }
        config.options.forEach(function (opt) {
            if (!opt || typeof opt.label !== "string" || typeof opt.value !== "string") {
                throw new Error(
                    "multi_select options need string label and value: " +
                        JSON.stringify(config, null, 2)
                );
            }
        });
    }

    function multiSelectEmptyLabel(config) {
        if (config.placeholder != null && config.placeholder !== "") {
            return String(config.placeholder);
        }
        return "All";
    }

    function multiSelectSummary(selected, options, emptyLabel) {
        if (!selected.length) {
            return emptyLabel;
        }
        if (selected.length === 1) {
            const match = options.find(function (opt) {
                return opt.value === selected[0];
            });
            return match ? match.label : selected[0];
        }
        return selected.length + " selected";
    }

    function buildMultiSelectUi($input, config, mode) {
        const sep = config.separator || MULTI_SELECT_SEP;
        const options = config.options || [];
        const emptyLabel = multiSelectEmptyLabel(config);
        const compact = mode === "filter";

        $input.data("kgridMultiSep", sep);
        $input.addClass(MULTI_SELECT_VALUE_CLASS);

        const $root = $("<div>")
            .addClass("kgrid-multi-select")
            .attr("data-mode", mode);
        const $panel = $("<div>").addClass("kgrid-multi-select-panel");
        let $toggle = null;

        if (compact) {
            $toggle = $("<button>")
                .attr({ type: "button", "aria-expanded": "false" })
                .addClass("kgrid-multi-select-toggle form-select form-select-sm");
            $panel.attr("hidden", "hidden");
            $root.append($toggle, $panel);
        } else {
            $root.addClass("kgrid-multi-select-open");
            $root.append($panel);
        }

        options.forEach(function (opt, index) {
            const uid = "kgrid_ms_" + CT.uuid() + "_" + index;
            const $label = $("<label>")
                .addClass("kgrid-multi-select-option")
                .attr("for", uid);
            $("<input>")
                .attr({
                    type: "checkbox",
                    id: uid,
                    value: opt.value,
                    class: "kgrid-multi-select-check",
                })
                .appendTo($label);
            $("<span>").addClass("kgrid-multi-select-label").text(opt.label).appendTo($label);
            $panel.append($label);
        });

        $input.before($root);
        $root.append($input);

        function selectedValues() {
            return CT.parseMultiSelectValue($input[0].value, sep);
        }

        function syncCheckboxesFromInput() {
            const selected = selectedValues();
            $panel.find("input[type='checkbox']").each(function () {
                this.checked = selected.indexOf(this.value) !== -1;
            });
            if ($toggle) {
                $toggle.text(multiSelectSummary(selected, options, emptyLabel));
            }
        }

        function syncInputFromCheckboxes(triggerChange) {
            const vals = [];
            $panel.find("input[type='checkbox']:checked").each(function () {
                vals.push(this.value);
            });
            const next = vals.join(sep);
            if ($input[0].value !== next) {
                $input[0].value = next;
                if (triggerChange) {
                    $input.trigger("change");
                }
            }
            if ($toggle) {
                $toggle.text(multiSelectSummary(vals, options, emptyLabel));
            }
        }

        function setOpen(open) {
            if (!$toggle) {
                return;
            }
            if (open) {
                // Leave the table/card overflow context so the list is fully visible.
                $panel.appendTo(document.body);
                $panel.addClass("kgrid-multi-select-panel-floating");
                $panel.removeAttr("hidden");
                $root.addClass("kgrid-multi-select-open");
                $toggle.attr("aria-expanded", "true");
                positionFilterPanel();
            } else {
                $panel.attr("hidden", "hidden");
                $root.removeClass("kgrid-multi-select-open");
                $toggle.attr("aria-expanded", "false");
                clearFilterPanelPosition();
                $panel.removeClass("kgrid-multi-select-panel-floating");
                $panel.insertAfter($toggle);
            }
        }

        function positionFilterPanel() {
            if (!$toggle) {
                return;
            }
            const rect = $toggle[0].getBoundingClientRect();
            const width = Math.max(rect.width, 12 * 16);
            let left = rect.left;
            const maxLeft = window.innerWidth - width - 8;
            if (left > maxLeft) {
                left = Math.max(8, maxLeft);
            }
            let top = rect.bottom + 2;
            const approxHeight = Math.min(14 * 16, options.length * 28 + 16);
            if (top + approxHeight > window.innerHeight - 8 && rect.top > approxHeight + 8) {
                top = rect.top - approxHeight - 2;
            }
            $panel.css({
                position: "fixed",
                top: top + "px",
                left: left + "px",
                width: width + "px",
                minWidth: width + "px",
                maxWidth: "min(18rem, calc(100vw - 16px))",
                zIndex: 1080,
            });
        }

        function clearFilterPanelPosition() {
            $panel.css({
                position: "",
                top: "",
                left: "",
                width: "",
                minWidth: "",
                maxWidth: "",
                zIndex: "",
            });
        }

        const ns = ".kgridMultiSelect_" + CT.uuid();

        $panel.on("change", "input[type='checkbox']", function () {
            syncInputFromCheckboxes(true);
        });

        $input.on("kgrid:multiselect:set", function () {
            syncCheckboxesFromInput();
        });

        if ($toggle) {
            $toggle.on("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                setOpen(!$root.hasClass("kgrid-multi-select-open"));
            });
            $(document).on("mousedown" + ns, function (e) {
                if (!$root.hasClass("kgrid-multi-select-open")) {
                    return;
                }
                if ($(e.target).closest($root).length || $(e.target).closest($panel).length) {
                    return;
                }
                setOpen(false);
            });
            $(window).on("resize" + ns + " scroll" + ns, function () {
                if ($root.hasClass("kgrid-multi-select-open")) {
                    positionFilterPanel();
                }
            });
        }

        const formBind = function () {
            const formEl = $input.prop("form") || ($input[0] && $input[0].form);
            if (!formEl) {
                return;
            }
            $(formEl).off("reset" + ns).on("reset" + ns, function () {
                setTimeout(syncCheckboxesFromInput, 0);
            });
        };
        formBind();
        setTimeout(formBind, 0);

        syncCheckboxesFromInput();
        return $root;
    }

    CT.registerFieldType("multi_select", {
        filterEvents: "change",
        filterDebounceMs: 0,
        validate(config, mode) {
            assertMultiSelectOptions(config, mode);
        },
        create({ config }) {
            const $input = $("<input type='hidden'>").addClass(MULTI_SELECT_VALUE_CLASS);
            if (config.separator) {
                $input.data("kgridMultiSep", config.separator);
            }
            return { $input, skipValueAttr: true };
        },
        mount(ctx) {
            buildMultiSelectUi(ctx.$input, ctx.config || {}, ctx.mode);
            if (ctx.mode === "update" && ctx.item && ctx.col && ctx.col.name) {
                const raw = ctx.item.attributes ? ctx.item.attributes[ctx.col.name] : null;
                if (raw != null && raw !== "") {
                    ctx.$input.val(raw);
                }
            }
        },
    });

    const DATE_RANGE_VALUE_CLASS = "kgrid-date-range-value";

    /** Calendar day from a date or `YYYY-MM-DD HH:MM:SS` filter value. */
    CT.dateRangeCalendarDate = function (value) {
        if (value == null || value === "") {
            return "";
        }
        const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value).trim());
        return match ? match[1] : "";
    };

    /** Inclusive end of a calendar day for DATETIME columns. */
    CT.dateRangeEndValue = function (date) {
        return date ? date + " 23:59:59" : "";
    };

    /**
     * `{ from, to }` calendar dates. If `to` is before `from`, `to` becomes `from`.
     * @param {*} spec
     * @returns {{ from: string, to: string }}
     */
    CT.normalizeDateRangeDefault = function (spec) {
        if (spec == null || typeof spec !== "object" || Array.isArray(spec)) {
            return { from: "", to: "" };
        }
        let from = CT.dateRangeCalendarDate(spec.from);
        let to = CT.dateRangeCalendarDate(spec.to);
        if (from && to && to < from) {
            to = from;
        }
        return { from: from, to: to };
    };

    CT.syncDateRangeVisible = function (hidden) {
        if (!hidden || !hidden.getAttribute) {
            return;
        }
        const id = hidden.getAttribute("data-kgrid-date-range");
        const root = id && hidden.ownerDocument.getElementById(id);
        if (!root) {
            return;
        }
        const doc = hidden.ownerDocument;
        const panel = doc.getElementById(id + "_panel");
        function boundInput(selector) {
            return root.querySelector(selector) || (panel && panel.querySelector(selector));
        }
        const bound = hidden.getAttribute("data-kgrid-date-bound");
        const visible = boundInput(
            bound === "to" ? ".kgrid-date-range-to" : ".kgrid-date-range-from"
        );
        if (!visible) {
            return;
        }
        const date = CT.dateRangeCalendarDate(hidden.value);
        if (visible.value !== date) {
            visible.value = date;
        }
        const display = root.querySelector(".kgrid-date-range-display");
        if (!display) {
            return;
        }
        const fromEl = boundInput(".kgrid-date-range-from");
        const toEl = boundInput(".kgrid-date-range-to");
        const text = formatDateRangeDisplay(fromEl && fromEl.value, toEl && toEl.value);
        if (display.value !== text) {
            display.value = text;
        }
        const clear = root.querySelector(".kgrid-date-range-clear");
        if (clear) {
            if (text) {
                clear.removeAttribute("hidden");
                root.classList.add("kgrid-date-range-has-value");
            } else {
                clear.setAttribute("hidden", "hidden");
                root.classList.remove("kgrid-date-range-has-value");
            }
        }
    };

    /** Fill empty date-range hiddens from `{ from, to }`. Does not replace a value already set. */
    CT.applyDateRangeDefault = function (formEl, name, spec) {
        const range = CT.normalizeDateRangeDefault(spec);
        if (!range.from && !range.to) {
            return;
        }
        const $fields = CT.filterFormFields(formEl, name);
        function fill(operator, date) {
            if (!date) {
                return;
            }
            const $match = $fields.filter(function () {
                return $(this).attr("data-operator") === operator;
            });
            if (!$match.length || $match.val()) {
                return;
            }
            $match.val(date);
            if ($match[0]) {
                $match[0].defaultValue = $match[0].value;
            }
        }
        fill(">=", range.from);
        fill("<=", range.to);
    };

    /*
     * type=text, not hidden: for type=hidden the value property IS defaultValue,
     * so form.reset() cannot restore the original bound.
     */
    (function installDateRangeValHooks() {
        const prev = $.valHooks.text || {};
        $.valHooks.text = {
            get: function (elem) {
                if (elem && elem.classList && elem.classList.contains(DATE_RANGE_VALUE_CLASS)) {
                    return elem.value;
                }
                return prev.get ? prev.get(elem) : undefined;
            },
            set: function (elem, value) {
                if (elem && elem.classList && elem.classList.contains(DATE_RANGE_VALUE_CLASS)) {
                    const date = CT.dateRangeCalendarDate(value);
                    const bound = elem.getAttribute("data-kgrid-date-bound");
                    elem.value = bound === "to" ? CT.dateRangeEndValue(date) : date;
                    CT.syncDateRangeVisible(elem);
                    return true;
                }
                return prev.set ? prev.set(elem, value) : undefined;
            },
        };
    })();

    /** Closed field shows `DD.MM.YYYY`. One side omitted stays blank around the dash. */
    function formatDateRangeDisplay(from, to) {
        function day(iso) {
            const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
            return match ? match[3] + "." + match[2] + "." + match[1] : "";
        }
        const start = day(from);
        const end = day(to);
        if (start && end) {
            return start + " – " + end;
        }
        if (start) {
            return start + " –";
        }
        if (end) {
            return "– " + end;
        }
        return "";
    }

    function dateRangeLabel(config, key, fallback) {
        const value = config && config[key];
        return value != null && value !== "" ? String(value) : fallback;
    }

    function buildDateRangeUi($from, config) {
        const $to = $from.data("kgridDateRangeTo");
        const rootId = "kgrid_dr_" + CT.uuid();
        const fromLabel = dateRangeLabel(config, "fromLabel", "From");
        const toLabel = dateRangeLabel(config, "toLabel", "To");
        const placeholder =
            config && config.placeholder != null && config.placeholder !== ""
                ? String(config.placeholder)
                : fromLabel + " – " + toLabel;
        const $root = $("<div>", { class: "kgrid-date-range", id: rootId });
        const panelId = rootId + "_panel";
        const $display = $(
            "<input type='text' readonly autocomplete='off' class='form-control form-control-sm kgrid-date-range-display'/>"
        )
            .attr("placeholder", placeholder)
            .attr("role", "button")
            .attr("aria-haspopup", "dialog")
            .attr("aria-expanded", "false")
            .attr("aria-controls", panelId);
        const $clear = $("<button>", {
            type: "button",
            class: "kgrid-date-range-clear",
            hidden: "hidden",
            "aria-label": "Clear",
            text: "×",
        });
        const $fromVisible = $(
            "<input autocomplete='off' type='date' class='form-control form-control-sm kgrid-date-range-from'/>"
        );
        const $toVisible = $(
            "<input autocomplete='off' type='date' class='form-control form-control-sm kgrid-date-range-to'/>"
        );
        const $panel = $("<div>", {
            class: "kgrid-date-range-panel",
            id: panelId,
            hidden: "hidden",
            role: "dialog",
            "aria-label": placeholder,
        });
        $panel.append(
            $("<label>", { class: "kgrid-date-range-bound" }).append(
                $("<span>", { class: "kgrid-date-range-label", text: fromLabel }),
                $fromVisible
            ),
            $("<label>", { class: "kgrid-date-range-bound" }).append(
                $("<span>", { class: "kgrid-date-range-label", text: toLabel }),
                $toVisible
            )
        );
        $root.append($display, $clear, $panel);
        $from.before($root);
        $from.attr("data-kgrid-date-range", rootId);
        $to.attr("data-kgrid-date-range", rootId);
        $root.append($from, $to);

        function writePair(from, to, asDefault) {
            if (from && to && to < from) {
                to = from;
            }
            $fromVisible.val(from || "");
            $toVisible.val(to || "");
            $from.val(from || "");
            $to.val(to || "");
            if (asDefault) {
                if ($from[0]) {
                    $from[0].defaultValue = $from[0].value;
                }
                if ($to[0]) {
                    $to[0].defaultValue = $to[0].value;
                }
            }
        }

        function setOpen(open) {
            if (open) {
                $panel.appendTo(document.body);
                $panel.addClass("kgrid-date-range-panel-floating");
                $panel.removeAttr("hidden");
                $root.addClass("kgrid-date-range-open");
                $display.attr("aria-expanded", "true");
                positionPanel();
            } else {
                $panel.attr("hidden", "hidden");
                $root.removeClass("kgrid-date-range-open");
                $display.attr("aria-expanded", "false");
                $panel.css({ position: "", top: "", left: "", width: "", zIndex: "" });
                $panel.removeClass("kgrid-date-range-panel-floating");
                $panel.insertAfter($clear);
            }
        }

        function positionPanel() {
            const rect = $display[0].getBoundingClientRect();
            const width = Math.min(Math.max(rect.width, 20 * 16), window.innerWidth - 16);
            let left = rect.left;
            const maxLeft = window.innerWidth - width - 8;
            if (left > maxLeft) {
                left = Math.max(8, maxLeft);
            }
            $panel.css({
                position: "fixed",
                top: rect.bottom + 2 + "px",
                left: left + "px",
                width: width + "px",
                zIndex: 1080,
            });
            const height = $panel[0].offsetHeight;
            let top = rect.bottom + 2;
            if (top + height > window.innerHeight - 8 && rect.top > height + 8) {
                top = rect.top - height - 2;
            }
            $panel.css("top", top + "px");
        }

        $fromVisible.add($toVisible).on("change", function () {
            writePair($fromVisible.val() || "", $toVisible.val() || "", false);
            $from.trigger("change");
        });

        $display.on("click", function (e) {
            e.preventDefault();
            setOpen(!$root.hasClass("kgrid-date-range-open"));
        });
        $display.on("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setOpen(!$root.hasClass("kgrid-date-range-open"));
            }
        });
        $clear.on("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            writePair("", "", false);
            $from.trigger("change");
            setOpen(false);
        });

        const ns = ".kgridDateRange_" + CT.uuid();
        $(document).on("mousedown" + ns, function (e) {
            if (!$root.hasClass("kgrid-date-range-open")) {
                return;
            }
            if ($(e.target).closest($root).length || $(e.target).closest($panel).length) {
                return;
            }
            setOpen(false);
        });
        $(document).on("keydown" + ns, function (e) {
            if (e.key === "Escape" && $root.hasClass("kgrid-date-range-open")) {
                setOpen(false);
            }
        });
        $(window).on("resize" + ns + " scroll" + ns, function () {
            if ($root.hasClass("kgrid-date-range-open")) {
                positionPanel();
            }
        });

        const formBind = function () {
            const formEl = $from.prop("form") || ($from[0] && $from[0].form);
            if (!formEl) {
                return;
            }
            $(formEl).off("reset" + ns).on("reset" + ns, function () {
                setTimeout(function () {
                    CT.syncDateRangeVisible($from[0]);
                    CT.syncDateRangeVisible($to[0]);
                }, 0);
            });
        };
        $from.data("kgridDateRangeBindReset", formBind);
        formBind();
        setTimeout(formBind, 0);

        const range = CT.normalizeDateRangeDefault(
            CT.filterDefaultValue ? CT.filterDefaultValue(config && config.default) : config && config.default
        );
        if (range.from || range.to) {
            writePair(range.from, range.to, true);
        }
    }

    CT.registerFieldType("date_range", {
        filterEvents: "change",
        filterDebounceMs: 0,
        validate(_config, mode) {
            if (mode !== "filter") {
                throw new Error("date_range is only valid as a filter");
            }
        },
        create() {
            const $from = $("<input type='text' autocomplete='off'>")
                .addClass(DATE_RANGE_VALUE_CLASS)
                .attr("data-operator", ">=")
                .attr("data-kgrid-date-bound", "from")
                .attr("tabindex", "-1")
                .attr("aria-hidden", "true");
            const $to = $("<input type='text' autocomplete='off'>")
                .addClass(DATE_RANGE_VALUE_CLASS)
                .attr("data-operator", "<=")
                .attr("data-kgrid-date-bound", "to")
                .attr("tabindex", "-1")
                .attr("aria-hidden", "true");
            $from.data("kgridDateRangeTo", $to);
            return { $input: $from, skipValueAttr: true };
        },
        mount(ctx) {
            buildDateRangeUi(ctx.$input, ctx.config || {});
        },
    });
})(window.KGrid);


/* --- interaction.js --- */
(function (CT) {
    /** @returns {"view"|"edit"} */
    CT.resolveDefaultInteraction = function (options) {
        if (options.defaultInteraction === "edit" || options.defaultInteraction === "view") {
            return options.defaultInteraction;
        }
        if (options.editmode === true) {
            return "edit";
        }
        if (options.editmode === false) {
            return "view";
        }
        return "view";
    };

    /** Host element that owns interaction CSS (.custom-table-shell). */
    CT.getTableInteractionHost = function ($host) {
        if ($host.hasClass("custom-table-shell")) {
            return $host;
        }
        const $shell = $host.find(".custom-table-shell").first();
        return $shell.length ? $shell : $host;
    };

    CT.applyInteraction = function ($host, mode, overrides) {
        const $shell = CT.getTableInteractionHost($host);
        const interaction = mode === "edit" ? "edit" : "view";
        $shell.attr("data-interaction", interaction);
        if (overrides && typeof overrides === "object") {
            if (overrides.create !== undefined) {
                $shell.attr("data-allow-insert", overrides.create ? "true" : "false");
            }
            if (overrides.update !== undefined) {
                $shell.attr("data-allow-update", overrides.update ? "true" : "false");
            }
            if (overrides.delete !== undefined) {
                $shell.attr("data-allow-delete", overrides.delete ? "true" : "false");
            }
            if (overrides.clone !== undefined) {
                $shell.attr("data-allow-clone", overrides.clone ? "true" : "false");
            }
        } else if (interaction === "edit") {
            $shell.removeAttr("data-allow-insert data-allow-update data-allow-delete data-allow-clone");
        }
    };
})(window.KGrid);


/* --- labels.js --- */
(function (CT) {
    /**
     * Setup labels row
     * @returns {jQuery}
     */
    CT.setupLabelsHeader = function (labelsThead, options) {
        const labelsRow = labelsThead.children("tr");

        const existingTh = labelsRow.children();
        const labelTemplate = existingTh.first().clone(true);
        existingTh.remove();
        const columns = [...options.columns];
        columns.forEach((col) => {
            if (col.hidden) {
                return;
            }

            let cell = labelTemplate.clone(true);
            CT.applyColumnDomAttrs(cell, col);
            CT.applyColumnCellMeta(cell, col);
            if (col.selection) {
                const $th = cell.empty();
                $("<input>", {
                    type: "checkbox",
                    class: "form-check-input kgrid-select-all",
                    "aria-label": options.selectionAllLabel || "Toggle all",
                }).appendTo($th);
                CT.applyColumnCellMeta($th, col);
                labelsRow.append($th);
                return;
            }
            const label = col.label ?? "";

            if (!col.features?.sort) {
                const tmp = cell.empty().html(label);
                if (label !== "") {
                    tmp.attr("title", label);
                }
                CT.applyColumnCellMeta(tmp, col);
                labelsRow.append(tmp);
                return;
            }
            if (!col.name) {
                throw new Error(
                    "Column must have a name when column.sortable is true: \n" +
                        JSON.stringify(col, null, 2)
                );
            }
            const $name = cell.find("span.column-label").text(label);
            if (label !== "") {
                $name.attr("title", label);
            }
            cell.children("a").attr("data-sortfld", col.name);
            cell.appendTo(labelsRow);
        });
        if (CT.hasActionColumn(options)) {
            $("<th>")
                .addClass("kgrid-row-actions")
                .attr("aria-label", "Actions")
                .appendTo(labelsRow);
        }

        return labelsRow;
    };
})(window.KGrid);


/* --- filters.js --- */
(function (CT) {
    const FILTER_DEBOUNCE_TIMER_KEY = "kgridFilterDebounceTimer";

    /**
     * Cancel a pending debounced filter submit on one control.
     * @param {JQuery} $input
     */
    CT.cancelFilterSubmit = function ($input) {
        const timer = $input.data(FILTER_DEBOUNCE_TIMER_KEY);
        if (timer) {
            clearTimeout(timer);
            $input.removeData(FILTER_DEBOUNCE_TIMER_KEY);
        }
    };

    /**
     * Cancel debounced submits for all fields associated with a filter form.
     * @param {HTMLFormElement|JQuery} form
     */
    CT.cancelFilterDebounces = function (form) {
        const formId = $(form).attr("id");
        if (!formId) {
            return;
        }
        $(document)
            .find("[form='" + formId + "']")
            .each(function () {
                CT.cancelFilterSubmit($(this));
            });
    };

    /**
     * Run a pending debounced submit immediately, if any.
     * @param {JQuery} $input
     */
    CT.flushFilterSubmit = function ($input) {
        const timer = $input.data(FILTER_DEBOUNCE_TIMER_KEY);
        if (!timer) {
            return;
        }
        clearTimeout(timer);
        $input.removeData(FILTER_DEBOUNCE_TIMER_KEY);
        const form = $input[0] && $input[0].form;
        if (form) {
            $(form).trigger("submit");
        }
    };

    /**
     * Optionally debounce filter submit (see resolveFilterDebounceMs / shouldDebounceFilterSubmit).
     * @param {JQuery} $input
     * @param {Function} onSubmit bound with control as `this`
     * @param {string|null} events resolved filter events
     * @param {number} debounceMs
     * @returns {Function}
     */
    CT.wrapFilterSubmitHandler = function ($input, onSubmit, events, debounceMs) {
        if (!CT.shouldDebounceFilterSubmit(events, debounceMs)) {
            return onSubmit;
        }
        const delay = debounceMs;
        return function filterSubmitDebounced() {
            CT.cancelFilterSubmit($input);
            const timer = setTimeout(
                function () {
                    $input.removeData(FILTER_DEBOUNCE_TIMER_KEY);
                    onSubmit.call(this);
                }.bind(this),
                delay
            );
            $input.data(FILTER_DEBOUNCE_TIMER_KEY, timer);
        };
    };

    CT.filterDefaultValue = function (defaultSpec) {
        if (defaultSpec != null && typeof defaultSpec === "object" && defaultSpec.value != null) {
            return defaultSpec.value;
        }
        return defaultSpec;
    };

    /** Hidden / persist filters survive reset and stay out of the visible filter row when appropriate. */
    CT.columnFilterPersisted = function (col) {
        const filter = col && col.filter ? col.filter : {};
        return !!(col && (col.hidden || filter.type === "hidden" || filter.persist));
    };

    /**
     * Ensure a named filter field exists on the hidden form (creates hidden input if needed).
     * @returns {HTMLInputElement|null}
     */
    CT.ensureFilterField = function (formEl, name, value, operator) {
        if (!formEl || !name || value == null || value === "") {
            return null;
        }
        let field = formEl.elements && formEl.elements.namedItem(name);
        if (field && field.length != null && !field.tagName) {
            field = field[0];
        }
        if (!field || !field.tagName) {
            field = document.createElement("input");
            field.type = "hidden";
            field.name = name;
            formEl.appendChild(field);
        }
        field.setAttribute("data-operator", operator || "=");
        field.value = String(value);
        field.defaultValue = String(value);
        return field;
    };

    CT.applyColumnDefaultFilters = function (formEl, columns) {
        if (!formEl || !columns) {
            return;
        }
        columns.forEach(function (col) {
            if (!col.name || (col.features && col.features.filter === false)) {
                return;
            }
            const filter = col.filter;
            if (!filter || filter.default == null || filter.default === "") {
                return;
            }
            const value = CT.filterDefaultValue(filter.default);
            if (value == null || value === "") {
                return;
            }
            if (filter.type === "date_range") {
                CT.applyDateRangeDefault(formEl, col.name, value);
                return;
            }
            const operator =
                filter.operator || (CT.columnFilterPersisted(col) ? "=" : "~=~");
            const $existing = CT.filterFormField(formEl, col.name);
            if (col.hidden || filter.type === "hidden" || !$existing.length) {
                CT.ensureFilterField(formEl, col.name, value, operator);
                return;
            }
            if (!$existing.val()) {
                $existing.val(String(value));
                $existing.attr("data-operator", operator);
            }
        });
    };

    /**
     * Re-apply persisted defaults on reset; optionally re-submit when URL lacks them.
     * @param {HTMLFormElement|JQuery} filterFormEl
     * @param {Object} options
     * @param {Object} [collection] KViews collection
     * @param {{ skipInitSubmit?: boolean }} [extra]
     */
    CT.setupDefaultFilters = function (filterFormEl, options, collection, extra) {
        const form = $(filterFormEl)[0];
        if (!form || !options || !options.features || !options.features.filtering) {
            return;
        }
        const columns = options.columns || [];
        CT.applyColumnDefaultFilters(form, columns);

        if (columns.some(CT.columnFilterPersisted)) {
            let resetting = false;
            $(form)
                .off("reset.kgridDefaultFilters")
                .on("reset.kgridDefaultFilters", function (e) {
                    if (resetting) {
                        return;
                    }
                    e.preventDefault();
                    CT.cancelFilterDebounces(form);
                    resetting = true;
                    try {
                        form.reset();
                        CT.applyColumnDefaultFilters(form, columns);
                        if (
                            collection &&
                            collection.filtering &&
                            typeof collection.filtering.handleSubmit === "function"
                        ) {
                            collection.filtering.handleSubmit(form);
                        } else {
                            $(form).trigger("submit");
                        }
                    } finally {
                        resetting = false;
                    }
                });
        }

        if (!collection || !collection.filtering) {
            return;
        }
        const persisted = columns.filter(function (col) {
            return (
                col.name &&
                col.filter &&
                col.filter.default != null &&
                col.filter.default !== "" &&
                CT.columnFilterPersisted(col)
            );
        });
        if (!persisted.length) {
            return;
        }
        const urlFilter = String(
            (collection.url &&
                collection.url.parameters &&
                collection.url.parameters.filter) ||
                ""
        );
        const missing = persisted.some(function (col) {
            if (col.filter && col.filter.type === "date_range") {
                const range = CT.normalizeDateRangeDefault(
                    CT.filterDefaultValue(col.filter.default)
                );
                if (range.from && urlFilter.indexOf(col.name + ">=") === -1) {
                    return true;
                }
                if (range.to && urlFilter.indexOf(col.name + "<=") === -1) {
                    return true;
                }
                return false;
            }
            return urlFilter.indexOf(col.name + "=") === -1;
        });
        if (missing && !(extra && extra.skipInitSubmit)) {
            collection.filtering.handleSubmit(form);
        }
    };

    /**
     * Where filter controls render. "header" (default) is the thead row.
     * "above" is a labeled bar before the table; the submit form stays hidden.
     * @returns {"header"|"above"}
     */
    CT.resolveFilterLayout = function (options) {
        const layout = options && options.filterLayout;
        if (layout == null || layout === "" || layout === "header") {
            return "header";
        }
        if (layout === "above") {
            return "above";
        }
        throw new Error(
            'filterLayout must be "header" or "above", got ' + JSON.stringify(layout)
        );
    };

    /**
     * Setup filtering.
     * Header layout: inputs live in <th> cells. A <form> cannot wrap a <tr>,
     * so each control uses form="" on a hidden <form id="…">.
     * Above layout: the same hidden form, with a labeled .kgrid-filter-bar before the table.
     * @returns {jQuery|null} hidden filter form element (for FilterForm / KViews)
     */
    CT.setupFilterHeader = function (table, options) {
        if (!options.features || !options.features.filtering) {
            return null;
        }
        const layout = CT.resolveFilterLayout(options);
        const theadFilters = table.find(".thead-filters");
        theadFilters.empty();

        const columns = [...options.columns];
        const filterFormId = "filter_form_" + CT.uuid();
        const filterForm = $("<form>")
            .attr("id", filterFormId)
            .attr("hidden", "hidden")
            .attr("aria-hidden", "true")
            .addClass("table-filter-form");

        let filtersRow = null;
        let $bar = null;
        if (layout === "above") {
            $bar = $("<div>").addClass("kgrid-filter-bar").insertBefore(table);
            filterForm.appendTo($bar);
        } else {
            filtersRow = $("<tr>").appendTo(theadFilters);
            filterForm.insertBefore(table);
        }

        columns.forEach((col) => {
            const filter = col.filter || {};
            const skipVisible = col.hidden || filter.type === "hidden";

            if (skipVisible) {
                if (col.features && col.features.filter === false) {
                    return;
                }
                if (!col.name) {
                    return;
                }
                const defVal = CT.filterDefaultValue(filter.default);
                if (defVal != null && defVal !== "") {
                    CT.ensureFilterField(
                        filterForm[0],
                        col.name,
                        defVal,
                        filter.operator || "="
                    );
                } else if (CT.columnFilterPersisted(col)) {
                    CT.ensureFilterField(filterForm[0], col.name, "", filter.operator || "=");
                }
                return;
            }

            let filterCell = null;
            if (layout === "header") {
                filterCell = $("<th>").appendTo(filtersRow).attr("data-label", col.label);
                CT.applyColumnCellMeta(filterCell, col);
                if (col.features.filter === false) {
                    return;
                }
            } else if (col.features.filter === false) {
                return;
            }
            if (!col.name) {
                throw new Error(
                    "Column must have a name when column.features.filter is true: \n" +
                        JSON.stringify(col, null, 2)
                );
            }
            if (layout === "above") {
                filterCell = $("<div>").addClass("kgrid-filter-field").appendTo($bar);
                $("<label>")
                    .addClass("kgrid-filter-label")
                    .text(col.label || col.name)
                    .appendTo(filterCell);
                CT.applyColumnCellMeta(filterCell, col);
            }

            let input;
            let pluggableResult = null;
            const pluggable = CT.createFieldInput({ mode: "filter", col, config: filter });
            if (pluggable) {
                pluggableResult = pluggable;
                input = pluggable.$input;
                input.appendTo(filterCell);
                CT.mountField({ mode: "filter", $input: input, col, config: filter });
            } else {
                switch (filter.type) {
                    case "select":
                        if (!filter.options) {
                            throw new Error(
                                "Column must have a filter.options array when column.filter.type is select: \n" +
                                    JSON.stringify(col, null, 2)
                            );
                        }
                        input = $("<select>").addClass("form-select form-select-sm");
                        if (Array.isArray(filter.options)) {
                            filter.options.forEach((opt) => {
                                if (!opt.label || typeof opt.value !== "string") {
                                    throw new Error(
                                        "Column must have an filter.options object with label and value when column.filter.type is select: \n" +
                                            JSON.stringify(col, null, 2)
                                    );
                                }
                                $("<option>")
                                    .text(opt.label)
                                    .attr("value", opt.value)
                                    .appendTo(input);
                            });
                        } else {
                            throw new Error(
                                "Column must have a filter.options array when column.filter.type is select: \n" +
                                    JSON.stringify(col, null, 2)
                            );
                        }
                        input.appendTo(filterCell);
                        break;
                    default:
                        if (!CT.isValidFilterType(filter.type)) {
                            throw new Error("Unknown filter type: " + filter.type);
                        }
                        input = $(
                            `<input autocomplete='off' type='${filter.type}' class='form-control form-control-sm'/>`
                        );
                        input.appendTo(filterCell);
                }
            }

            if (filter.type === "date_range") {
                filterCell.find("input.kgrid-date-range-value").each(function () {
                    this.setAttribute("form", filterFormId);
                    this.setAttribute("name", col.name);
                    filterForm[0].appendChild(this);
                });
                const bindReset = input.data("kgridDateRangeBindReset");
                if (typeof bindReset === "function") {
                    bindReset();
                }
            } else {
                const operator =
                    filter.operator ||
                    (filter.type === "multi_select" ? "><" : undefined);
                if (operator != null) {
                    input.attr("data-operator", operator);
                }
                input.attr("form", filterFormId);
                input.attr("name", col.name);

                const defVal = CT.filterDefaultValue(filter.default);
                if (defVal != null && defVal !== "" && !input.val()) {
                    const normalized =
                        filter.type === "multi_select"
                            ? CT.normalizeMultiSelectValue(defVal, filter.separator)
                            : String(defVal);
                    input.val(normalized);
                    input.attr("data-default", normalized);
                    if (input[0]) {
                        input[0].defaultValue = normalized;
                    }
                }
            }

            if (layout === "above") {
                let $labeled = input;
                if (filter.type === "date_range") {
                    $labeled = filterCell.find(".kgrid-date-range-display");
                } else if (filter.type === "multi_select") {
                    $labeled = filterCell.find(".kgrid-multi-select-toggle");
                }
                if ($labeled && $labeled.length) {
                    const controlId =
                        filterFormId +
                        "_" +
                        String(col.name).replace(/[^A-Za-z0-9_-]/g, "_");
                    if (!$labeled.attr("id")) {
                        $labeled.attr("id", controlId);
                    }
                    filterCell.children("label.kgrid-filter-label").attr("for", $labeled.attr("id"));
                }
            }

            const submitFilterForm = function () {
                const form = this.form;
                if (form) {
                    $(form).trigger("submit");
                }
            };
            CT.bindFilterInputEvents({
                type: filter.type,
                $input: input,
                onSubmit: submitFilterForm,
                createResult: pluggableResult,
                filterConfig: filter,
            });
        });

        if (layout === "header" && CT.hasActionColumn(options)) {
            $("<th>")
                .addClass("kgrid-row-actions")
                .attr("data-label", "Actions")
                .appendTo(filtersRow);
        }

        if ($bar && !$bar.children(".kgrid-filter-field").length) {
            filterForm.insertBefore(table);
            $bar.remove();
        }

        return filterForm;
    };

    /** Write current form fields into collection.url.parameters.filter (same rules as KViews Filtering). */
    CT.syncFormFiltersToCollectionUrl = function (form, collection) {
        if (!form || !collection || !collection.url) {
            return;
        }
        if (!collection.url.parameters) {
            collection.url.parameters = {};
        }
        const filter = [];
        const els = form.elements;
        if (!els) {
            return;
        }
        for (let i = 0; i < els.length; i++) {
            const el = els[i];
            if (!el || !el.name) {
                continue;
            }
            const $el = $(el);
            const value = $el.val();
            if (value == null || value === "") {
                continue;
            }
            const operator = $el.attr("data-operator") || $el.data("operator") || "=";
            filter.push(el.name + operator + value);
        }
        collection.offset = 0;
        if (filter.length) {
            collection.url.parameters.filter = filter.join(",");
        } else {
            delete collection.url.parameters.filter;
        }
    };

    CT.FilterForm = function (form) {
        this.form = $(form)[0];
        this.filter = (name, value, operator = "~=~") => {
            if (!this.form) return this;
            let $field = CT.filterFormField(this.form, name);
            if (!$field.length) {
                CT.ensureFilterField(this.form, name, value, operator);
                $field = CT.filterFormField(this.form, name);
            }
            if (!$field.length) return this;
            CT.flushFilterSubmit($field);
            $field.val(value);
            const oldOperator = $field.attr("data-operator");
            $field.attr("data-operator", operator);
            $(this.form).trigger("submit");
            $field.attr("data-operator", oldOperator);
            return this;
        };
        this.ensure = (name, value, operator = "=") => {
            CT.ensureFilterField(this.form, name, value, operator);
            return this;
        };
        this.reset = () => {
            if (this.form) {
                CT.cancelFilterDebounces(this.form);
                this.form.reset();
            }
            return this;
        };
    };
})(window.KGrid);


/* --- cells.js --- */
(function (CT) {
    /**
     * Bootstrap switch wrapper around a checkbox used as a boolean flag.
     * @param {JQuery} $input
     * @returns {JQuery} wrapper
     */
    CT.wrapFlagSwitch = function ($input) {
        $input
            .attr({ type: "checkbox", role: "switch", value: "1" })
            .removeClass("form-control form-input form-control-sm")
            .addClass("form-check-input");
        return $("<div class='form-check form-switch kgrid-flag-switch mb-0'>").append($input);
    };

    /**
     * Setup data cell
     * @param {Object} col
     * @param {jQuery} editForm hidden anchor form (fields use form="id")
     * @returns {jQuery}
     */
    CT.setupCell = function (col, editForm) {

        const formId = editForm ? editForm.attr("id") : null;

        const c = {...col };
        const $cell = $("<td>").attr("data-label", col.label);
        CT.applyColumnCellMeta($cell, col);

        CT.applyColumnDomAttrs($cell, c);

        let cellContent = $("<div>").addClass("cell-content");
        cellContent.html(c.display.template ?? `{{${c.name}}}`);
        cellContent.appendTo($cell);

        if (editForm==null ||  !col.features.update) {
            cellContent.clone(true).removeClass('cell-content').addClass('cell-input').appendTo($cell);
            return $cell;
        }

        if(!c.name) {
            throw new Error("Column must have a name when column.features.update is true: \n"+JSON.stringify(col,null,2));
        }

        const updateConfig = c.update;
        const updateType = updateConfig.type ?? "text";
        let input;
        let skipValueAttr = false;

        const pluggable = CT.createFieldInput({ mode: "update", col, config: updateConfig });
        if (pluggable) {
            input = pluggable.$input;
            skipValueAttr = !!pluggable.skipValueAttr;
        } else {
            switch(updateType) {
                case "textarea":
                    input = $(`<textarea class='form-input form-control form-control-sm'>{{${updateConfig.value??c.name}}}</textarea>`);
                    skipValueAttr = true;
                    break;
                case "select":
                    input = $(`<select class='form-input form-control form-control-sm'/>`);
                    if(!Array.isArray(updateConfig.options)) {
                        throw new Error("Select column must have an update.options array when column.features.update is true: \n"+JSON.stringify(col,null,2));
                    }
                    updateConfig.options.forEach((opt) => {
                        if(typeof opt.label !== "string" || typeof opt.value === "undefined") {
                            throw new Error("Select update.options entries need label and value: \n"+JSON.stringify(col,null,2));
                        }
                        $("<option>").text(opt.label).attr("value", opt.value).appendTo(input);
                    });
                    skipValueAttr = true;
                    break;
                case "hidden":
                    input = $(`<input type='hidden' class='form-input form-control form-control-sm'/>`);
                    break;
                case "displayonly": {
                    const tpl =
                        updateConfig.template ||
                        c.display.template ||
                        `{{${c.name}}}`;
                    $("<div>").addClass("cell-input").append(tpl).appendTo($cell);
                    return $cell;
                }
                case "checkbox":
                    input = $("<input autocomplete='off' type='checkbox' class='form-check-input'/>");
                    skipValueAttr = true;
                    break;
                default:
                    if(CT.isValidInputType(updateType)) {
                        input = $(`<input autocomplete='off' type='${updateType}' class='form-input form-control form-control-sm'/>`);
                    } else {
                        throw new Error("Invalid update updateConfig type: "+JSON.stringify(updateConfig,null,2));
                    }
            }
            input.attr("data-type", updateType);
        }

        if(updateConfig.attrs && typeof updateConfig.attrs === 'object') {
            Object.keys(updateConfig.attrs).forEach(k => input.attr(k, updateConfig.attrs[k]));
        }

        input.attr("form",formId);
        input.attr("name",c.name);
        if (!skipValueAttr && updateType !== "textarea") {
            const rawValue = updateConfig.value ?? `{{${c.name}}}`;
            if (rawValue != null && typeof rawValue !== "object") {
                input.attr("value", rawValue);
            }
        }

        if(c.hidden) {
            input.attr("type","hidden").appendTo(editForm);
            return $cell;
        }


        if(updateConfig.disabled) input.attr("disabled",true);
        if(updateConfig.readonly) input.attr("readonly",true);
        if(updateConfig.required) input.attr("required",true);

        if(updateConfig.attrs && typeof updateConfig.attrs === 'object') {
            Object.keys(updateConfig.attrs).forEach(k => input.attr(k, updateConfig.attrs[k]));
        }
        if(!updateConfig.disabled && !updateConfig.readonly)
            input.attr("onchange","$(this).parents('tr').addClass('editing')");

        const $control = updateType === "checkbox" ? CT.wrapFlagSwitch(input) : input;
        $("<div>").addClass("cell-input").append($control).appendTo($cell);
        return $cell;
    };
})(window.KGrid);


/* --- data-body.js --- */
(function (CT) {
    CT.setupNoDataTbody = function (noDataTbody, options, noVisibleCols) {
        const td = noDataTbody.find("td")
            .attr("colspan", noVisibleCols);

        if(options.noDataTemplate) {
            td.html(options.noDataTemplate);
        }
        return td;
    };

    /**
     * Fill a data <tr> with cells + optional row-actions (KViews item template).
     * @param {JQuery} dataRow
     * @param {Object} options
     * @returns {JQuery} dataRow
     */
    CT.fillDataRow = function (dataRow, options) {
        const columns = [...options.columns];
        const dataRowFormId = "data_row_form_"+CT.uuid()+"_{{this.id}}";
        const editForm = options.features && options.features.update
            ? $("<form class='edit-form table-row-form'>").attr("id", dataRowFormId)
            : null;

        columns.forEach(col => {
            const dataCell = CT.setupCell(col,editForm);
            if(!col.hidden) {
                dataCell.appendTo(dataRow);
            }
        });

        if (CT.hasActionColumn(options)) {
            const buttonColumn = $("<td>").addClass("kgrid-row-actions").appendTo(dataRow);
            CT.renderRowActions(buttonColumn, options, dataRowFormId);
        }
        if (editForm) {
            CT.anchorRowForm(editForm, dataRow);
        }
        return dataRow;
    };

    CT.setupDataBody = function (dataBody, options, labelsRow, filterForm, pagingFooter, noDataTbody) {
        const dataRow = $("<tr>").appendTo(dataBody);
        if(options.dataRowAttrs && typeof options.dataRowAttrs!=="object") {
            throw new Error("options.dataRowAttrs must be an object");
        }
        const dataRowAttrs = {...(options.dataRowAttrs ?? {})};
        Object.keys(dataRowAttrs).forEach(attr => dataRow.attr(attr,dataRowAttrs[attr]));

        {
            dataBody.data("emptyview",noDataTbody);

            if(options?.features?.sorting) {
                dataBody.data("sort",labelsRow);
            }
            if(pagingFooter) {
                dataBody.data("paging",pagingFooter.find(".pages"))
                    .data("pagesizeinp",pagingFooter.find(".pagesize"))
                    .data("totalrecscount",pagingFooter.find(".totalrecscount"));
            }

            if(filterForm) {
                dataBody.data("filter",filterForm);
            }

            if(options.type) {
                dataBody.data("type",options.type);
            }
        }

        CT.fillDataRow(dataRow, options);
        return dataBody;
    };

    CT.setupPagingFooter = function (footer, options, noVisibleCols) {
        CT.log("setupPagingFooter",footer,options,noVisibleCols);
        if(options.pagingFooterAttrs && CT.isPlainObject(options.pagingFooterAttrs)) {
            Object.keys(options.pagingFooterAttrs).forEach(att => footer.attr(att,options.pagingFooterAttrs[att]));
        }
        CT.log("noVisibleCols",noVisibleCols);
        footer.find("td").attr("colspan",noVisibleCols);
        return footer;
    };
})(window.KGrid);


/* --- insert-row.js --- */
(function (CT) {
    /**
     * Setup new record row
     * @returns {jQuery}
     */
    CT.setupNewRecordForm = function (table, options, grid) {
        if(!options.insertFormRow || !CT.isPlainObject(options.insertFormRow)) {
            table.find(".before-main-tbody").remove();
            table.find(".after-main-tbody").remove();
            return;
        }

        const columns = [...options.columns];

        const newRecordRow = $("<tr>").addClass("new-record-row");
        const position = options.insertFormRow?.position ?? "top";
        if(position==="top") {
            table.find(".after-main-tbody").remove();
            newRecordRow.appendTo(table.find(".before-main-tbody"));
        }
        else {
            table.find(".before-main-tbody").remove();
            newRecordRow.appendTo(table.find(".after-main-tbody"));
        }

        const newRecordFormId = "new_record_row_form_"+CT.uuid();
        const newRecordForm = $("<form class='table-row-form'>").attr("id",newRecordFormId)
            .off("submit").on("submit",(event)=>{
                event.preventDefault();
                const data = CT.serializeForm(event.target, columns);
                Object.keys(data).forEach(key => {
                    if(columns.find(col => col.name === key)?.insert?.dontsave) {
                        delete data[key];
                    }
                });
                grid.instance.newItem(data).then(()=>{
                    event.target.reset();
                    if(typeof options.onNewItemCreated=="function") {
                        options.onNewItemCreated(data, event.target);
                    }
                }).catch(CT.onError);
            });

        columns.forEach(col => {

            if(col.hidden) {
                if(options.features?.create && col.features?.create) {
                    const input = $("<input type='hidden'>")
                        .attr("name",col.name)
                        .attr("form",newRecordFormId).appendTo(newRecordForm);
                    if(col.insert.default) {
                        input.val(col.insert.default);
                    }
                }
                return;
            }
            if(!col.features.create){
                const $empty = $("<td>").appendTo(newRecordRow).attr("data-label", col.label);
                CT.applyColumnCellMeta($empty, col);
                return;
            }

            const insertConfig = col.insert;
            if(!insertConfig || !CT.isPlainObject(insertConfig)) {
                throw new Error("Column must have an insert config object when column.features.create is true: \n"+JSON.stringify(col,null,2));
            }

            if(!insertConfig.type) {
                throw new Error("Column must have an insert.type when column.features.insert is true: \n"+JSON.stringify(col,null,2));
            }

            let input;
            const insertType = insertConfig.type ?? "text";
            const pluggable = CT.createFieldInput({ mode: "insert", col, config: insertConfig });
            if (pluggable) {
                input = pluggable.$input;
            } else {
                switch(insertType) {
                    case "textarea":
                        input = $(`<textarea class='form-input form-control form-control-sm'>`);
                        break;
                    case "select":
                        input = $(`<select class='form-input form-control form-control-sm'/>`);
                        if(!insertConfig.options || !Array.isArray(insertConfig.options)) {
                            throw new Error("Column must have an insert.options array when column.features.insert is true: \n"+JSON.stringify(col,null,2));
                        }
                        insertConfig.options.forEach((opt)=>{
                            if(typeof opt.label!="string" || typeof opt.value=="undefined") {
                                throw new Error("Column must have an insert.options object with label and value when column.features.insert is true: \n"+JSON.stringify(col,null,2));
                            }
                            $("<option>").text(opt.label).attr("value",opt.value).appendTo(input);
                        });
                        break;
                    case "hidden":
                        input = $(`<input type='hidden' class='form-input form-control form-control-sm'/>`);
                        break;
                    case "checkbox":
                        input = $("<input autocomplete='off' type='checkbox' class='form-check-input'/>");
                        input.attr("data-type", insertType);
                        break;
                    default:
                        if(CT.isValidInputType(insertType)) {
                            input = $(`<input autocomplete='off' type='${insertType}' class='form-input form-control form-control-sm'/>`);
                        } else {
                            throw new Error("Invalid type: "+JSON.stringify(insertConfig,null,2));
                        }
                        input.attr("data-type", insertType);
                }
            }

            const rawDefault = (typeof insertConfig.default === "object" && insertConfig.default && insertConfig.default.value != null)
                ? insertConfig.default.value
                : insertConfig.default;
            if (insertType === "checkbox") {
                const on = CT.isFlagOn(rawDefault);
                input.prop("checked", on).prop("defaultChecked", on);
            } else if(insertConfig.default != null && insertConfig.default !== "" && !input.val()) {
                if(String(rawDefault).trim()) {
                    input.val(rawDefault).trigger("change");
                    if (input[0] && "defaultValue" in input[0]) {
                        input[0].defaultValue = input[0].value;
                    }
                }
            }

            if(insertConfig.attrs && typeof insertConfig.attrs === 'object') {
                Object.keys(insertConfig.attrs).forEach(k => input.attr(k, insertConfig.attrs[k]));
            }

            input.attr("form",newRecordFormId).attr("name",col.name);
            if(insertConfig.disabled) {
                input.attr("disabled",true);
            }
            if(insertConfig.readonly) {
                input.attr("readonly",true);
            }
            if(insertConfig.required) {
                input.attr("required",true);
            }
            if(insertConfig.attrs && typeof insertConfig.attrs === 'object') {
                Object.keys(insertConfig.attrs).forEach(k => input.attr(k, insertConfig.attrs[k]));
            }

            if(insertConfig.type!=="hidden") {
                const $control = insertType === "checkbox" ? CT.wrapFlagSwitch(input) : input;
                const $td = $("<td>").append($control).appendTo(newRecordRow).attr("data-label", col.label);
                CT.applyColumnCellMeta($td, col);
            }
            CT.mountField({
                mode: "insert",
                $input: input,
                col,
                config: insertConfig,
                formEl: newRecordForm[0],
                rowEl: newRecordRow[0],
            });
            if(insertConfig.events && Array.isArray(insertConfig.events)) {
                insertConfig.events.forEach(ev=>{
                    input.off(ev.event).on(ev.event, function(e, ...args) {
                        if (typeof ev.callback === "function") ev.callback(e, newRecordForm[0],newRecordRow[0], ...args);
                    });
                });
            }
        });
        CT.anchorRowForm(newRecordForm, newRecordRow);
        const actionColumn = $("<td>")
            .addClass("kgrid-row-actions")
            .appendTo(newRecordRow)
            .attr("data-label", "action");
        const grp = $("<div>").addClass("btn-group").appendTo(actionColumn);
        $("<button>").addClass("btn btn-sm btn-primary new-item-btn")
            .html("<i class='fas fa-plus-square'></i>")
            .attr("form",newRecordFormId)
            .attr("type","submit")
            .appendTo(grp);

        if (typeof options.onInsertRowReady === "function") {
            options.onInsertRowReady(newRecordForm[0], newRecordRow[0]);
        }

        return newRecordRow;
    };
})(window.KGrid);


/* --- events.js --- */
(function (CT) {
    /**
     * Setup events for item after render
     */
    CT.setupEvents = function (item, table, options, colMap) {
        const view = item.views[0];
        if (view && view.el && typeof CT.applyLayoutToRow === "function") {
            CT.applyLayoutToRow(view.el, options.columns);
        }
        if (typeof CT.bindSelectionRow === "function") {
            CT.bindSelectionRow(item, view, table, options);
        }

        options.columns.forEach(col=>{
            col.display.events.forEach(event=>{
                if(!event.selector || !event.event || !event.callback)
                    throw new Error("Invalid event: "+JSON.stringify(event,null,2));

                view.el.find(event.selector).off(event.event).on(event.event,(e)=>{
                    if(typeof event.callback!=="function")
                        throw new Error("Event callback must be a function: "+JSON.stringify(event,null,2));
                    event.callback(e,item,view);
                });
            });

            if(options.features.update) {
                col.update.events.forEach((event)=>{
                    if(!event.event || !event.callback)
                        throw new Error("Invalid event: "+JSON.stringify(event,null,2));

                    view.el.find("[name='"+col.name+"']").off(event.event).on(event.event,function(e,...args){
                        CT.log("event",event,e,this,args);
                        if(typeof event.callback!=="function")
                            throw new Error("Event callback must be a function: "+JSON.stringify(event,null,2));
                        event.callback(e,item,view,...args);
                    });
                });
            }
        });

        if(options.features.update) {
            view.el.find("[data-type]").each((index, el) => {
                const type = el.getAttribute("data-type");
                if (!CT.isPluggableFieldType(type)) {
                    return;
                }
                const col = colMap.get(el.name);
                if (!col?.update) {
                    return;
                }
                CT.mountField({
                    mode: "update",
                    $input: $(el),
                    col,
                    config: col.update,
                    item,
                    view,
                });
            });

            view.el.find("select[data-type='select']").each((index, input) => {
                const col = colMap.get(input.name);
                if (!col) {
                    return;
                }
                const val = item.attributes[col.name];
                if (val == null || val === "") {
                    return;
                }
                $(input).val(typeof val === "boolean" ? String(val) : val);
            });

            view.el.find("input[type='checkbox']").each((index, input) => {
                const col = colMap.get(input.name);
                if (!col) {
                    return;
                }
                input.checked = CT.isFlagOn(item.attributes[col.name]);
            });

            view.el.find("form.edit-form").off("submit").on("submit",(event)=>{
                const form = event.target;
                event.preventDefault();
                const instance = $(form).parents("[data-type=item]").data().instance;
                const data = CT.serializeForm(form);
                Object.keys(data).forEach(key => {
                    if(options.columns.find(col => col.name === key)?.update?.dontsave) {
                        delete data[key];
                    }
                });
                instance.update(data).catch(CT.onError);
            });
        }

        const ra = CT.resolveRowActions(options);
        CT.applyRowActionVisibility(view.el, item, ra.menuItems);
        CT.mountRowActionDropdowns(view.el);
        const hasClone = ra.menuItems.some((it) => it.action === "clone");
        const hasDelete = ra.menuItems.some((it) => it.action === "delete");

        if (hasClone) {
            view.el.find(".clone-item").off("click").on("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                if (typeof options.onClone === "function") {
                    options.onClone(item, view, event);
                }
            });
        }

        if (hasDelete) {
            view.el.find(".delete-item").off("click").on("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                view.el.addClass("confirm-delete");
                const clearConfirmState = () => view.el.removeClass("confirm-delete");
                const indexAttr = $(event.currentTarget)
                    .closest("[data-kgrid-action-index]")
                    .attr("data-kgrid-action-index");
                const action =
                    indexAttr != null ? ra.menuItems[Number(indexAttr)] : null;
                const message =
                    action && typeof action.confirm === "string" ? action.confirm : null;
                const ask = message
                    ? (ok, cancel) => CT.confirm(message, ok, cancel)
                    : (ok, cancel) =>
                          CT.runDeleteConfirm({ item, view, options }, ok, cancel);
                ask(
                    () => {
                        item.delete().catch(CT.onError).finally(clearConfirmState);
                    },
                    clearConfirmState
                );
            });
        }

        const customById = new Map();
        ra.menuItems.forEach((it) => {
            if (it.id && typeof it.callback === "function") {
                customById.set(it.id, it.callback);
            }
        });
        if (customById.size) {
            view.el
                .find("[data-kgrid-action]")
                .off("click.kgridAction")
                .on("click.kgridAction", (event) => {
                    const id = event.currentTarget.getAttribute("data-kgrid-action");
                    const cb = customById.get(id);
                    if (!cb) {
                        return;
                    }
                    event.preventDefault();
                    event.stopPropagation();
                    cb(event, item, view);
                });
        }

        if (typeof options.onRowFields === "function") {
            options.onRowFields(item, view, table);
        }
    };
})(window.KGrid);


/* --- preferences.js --- */
/**
 * User preferences: column layout (order + hide), filter values, sort, and paging.
 * Layout is keyed by storageKey. Filters, sort, and paging also use filterStorageScope.
 */
(function (CT) {
    CT.PREFERENCES_VERSION = 1;

    CT.localStoragePreferences = {
        get: function (key) {
            try {
                const root = typeof window !== "undefined" ? window : globalThis;
                const ls = root && root.localStorage;
                if (!ls) {
                    return null;
                }
                const raw = ls.getItem(key);
                return raw ? JSON.parse(raw) : null;
            } catch (err) {
                return null;
            }
        },
        set: function (key, value) {
            try {
                const root = typeof window !== "undefined" ? window : globalThis;
                const ls = root && root.localStorage;
                if (!ls) {
                    return;
                }
                if (value == null) {
                    ls.removeItem(key);
                    return;
                }
                ls.setItem(key, JSON.stringify(value));
            } catch (err) {
                /* quota / private mode */
            }
        },
    };

    CT.preferencesStorageFor = function (options) {
        if (options && options.preferencesStorage) {
            return options.preferencesStorage;
        }
        if (CT._config && CT._config.preferencesStorage) {
            return CT._config.preferencesStorage;
        }
        return CT.localStoragePreferences;
    };

    CT.layoutStorageKey = function (storageKey) {
        return "kgrid:" + storageKey + ":layout";
    };

    CT.filtersStorageKey = function (storageKey, scope) {
        let key = "kgrid:" + storageKey + ":filters";
        if (scope != null && String(scope) !== "") {
            key += ":" + String(scope);
        }
        return key;
    };

    CT.viewStorageKey = function (storageKey, scope) {
        let key = "kgrid:" + storageKey + ":view";
        if (scope != null && String(scope) !== "") {
            key += ":" + String(scope);
        }
        return key;
    };

    CT.chooserColumns = function (columns) {
        return (columns || []).filter(function (col) {
            return col && col.name && !col.hidden && !col.selection;
        });
    };

    CT.layoutFromColumns = function (columns) {
        return {
            v: CT.PREFERENCES_VERSION,
            columns: CT.chooserColumns(columns).map(function (col) {
                return { name: col.name, hidden: !!col.userHidden };
            }),
        };
    };

    CT.parseFilterExpression = function (part) {
        const s = String(part || "");
        const ops = ["~=~", ">=", "<=", "!=", "=", ">", "<"];
        for (let i = 0; i < ops.length; i++) {
            const op = ops[i];
            const idx = s.indexOf(op);
            if (idx > 0) {
                return {
                    name: s.slice(0, idx),
                    operator: op,
                    value: s.slice(idx + op.length),
                };
            }
        }
        return null;
    };

    CT.isUserFilterColumn = function (col) {
        return !!(
            col &&
            col.name &&
            !col.hidden &&
            (!col.features || col.features.filter !== false)
        );
    };

    CT.readUserFilters = function (form, columns) {
        if (!form) {
            return [];
        }
        const out = [];
        (columns || []).forEach(function (col) {
            if (!CT.isUserFilterColumn(col)) {
                return;
            }
            let $fields = CT.filterFormFields(form, col.name);
            if (!$fields.length) {
                $fields = CT.filterFormField(form, col.name);
            }
            if (!$fields.length) {
                return;
            }
            if ($fields.length > 1) {
                $fields.each(function () {
                    const $el = $(this);
                    const bound = $el.val();
                    if (bound == null || bound === "" || (Array.isArray(bound) && !bound.length)) {
                        return;
                    }
                    out.push({
                        name: col.name,
                        value: Array.isArray(bound) ? bound : String(bound),
                        operator:
                            $el.attr("data-operator") ||
                            (col.filter && col.filter.operator) ||
                            ">=",
                    });
                });
                return;
            }
            const $field = $fields;
            const value = $field.val();
            if (value == null || value === "" || (Array.isArray(value) && !value.length)) {
                return;
            }
            const operator =
                $field.attr("data-operator") ||
                (col.filter && col.filter.operator) ||
                "~=~";
            out.push({
                name: col.name,
                value: Array.isArray(value) ? value : String(value),
                operator: operator,
            });
        });
        return out;
    };

    CT.applyUserFilters = function (form, columns, saved) {
        if (!form || !saved || !Array.isArray(saved.filters)) {
            return;
        }
        saved.filters.forEach(function (entry) {
            if (!entry || !entry.name) {
                return;
            }
            const col = (columns || []).find(function (c) {
                return c && c.name === entry.name;
            });
            if (!CT.isUserFilterColumn(col)) {
                return;
            }
            if (entry.value == null || entry.value === "") {
                return;
            }
            const $bounds = CT.filterFormFields(form, entry.name);
            if ($bounds.length > 1) {
                if (!entry.operator) {
                    return;
                }
                const $match = $bounds.filter(function () {
                    return $(this).attr("data-operator") === entry.operator;
                });
                if ($match.length) {
                    $match.val(entry.value);
                }
                return;
            }
            let $field = CT.filterFormField(form, entry.name);
            if (!$field.length) {
                CT.ensureFilterField(form, entry.name, entry.value, entry.operator);
                $field = CT.filterFormField(form, entry.name);
            }
            if (!$field.length) {
                return;
            }
            $field.val(entry.value);
            if (entry.operator) {
                $field.attr("data-operator", entry.operator);
            }
        });
    };

    /** Copy URL filter parts onto the form when the field is missing or empty. */
    CT.ensureUrlFiltersOnForm = function (form, collection) {
        if (!form || !collection || !collection.url || !collection.url.parameters) {
            return;
        }
        const urlFilter = String(collection.url.parameters.filter || "");
        if (!urlFilter) {
            return;
        }
        urlFilter.split(",").forEach(function (part) {
            const parsed = CT.parseFilterExpression(part.trim());
            if (!parsed || !parsed.name || parsed.value === "") {
                return;
            }
            const $bounds = CT.filterFormFields(form, parsed.name);
            if ($bounds.length > 1) {
                const $match = $bounds.filter(function () {
                    return $(this).attr("data-operator") === parsed.operator;
                });
                if ($match.length && !$match.val()) {
                    $match.val(parsed.value);
                }
                return;
            }
            const $existing = CT.filterFormField(form, parsed.name);
            if ($existing.length && $existing.val()) {
                return;
            }
            if ($existing.length) {
                $existing.val(parsed.value);
                $existing.attr("data-operator", parsed.operator);
                return;
            }
            CT.ensureFilterField(form, parsed.name, parsed.value, parsed.operator);
        });
    };

    CT.preferencesLoadLayout = function (options) {
        if (!options || !options.storageKey) {
            return null;
        }
        const stored = CT.preferencesStorageFor(options).get(
            CT.layoutStorageKey(options.storageKey)
        );
        if (!stored || stored.v !== CT.PREFERENCES_VERSION || !Array.isArray(stored.columns)) {
            return null;
        }
        return stored;
    };

    CT.preferencesSaveLayout = function (options, layout) {
        if (!options || !options.storageKey) {
            return;
        }
        CT.preferencesStorageFor(options).set(
            CT.layoutStorageKey(options.storageKey),
            layout
        );
    };

    CT.preferencesLoadFilters = function (options) {
        if (!options || !options.storageKey) {
            return null;
        }
        const stored = CT.preferencesStorageFor(options).get(
            CT.filtersStorageKey(options.storageKey, options.filterStorageScope)
        );
        if (!stored || stored.v !== CT.PREFERENCES_VERSION || !Array.isArray(stored.filters)) {
            return null;
        }
        return stored;
    };

    CT.preferencesSaveFilters = function (options, filters) {
        if (!options || !options.storageKey) {
            return;
        }
        CT.preferencesStorageFor(options).set(
            CT.filtersStorageKey(options.storageKey, options.filterStorageScope),
            { v: CT.PREFERENCES_VERSION, filters: filters || [] }
        );
    };

    CT.preferencesLoadView = function (options) {
        if (!options || !options.storageKey) {
            return null;
        }
        const stored = CT.preferencesStorageFor(options).get(
            CT.viewStorageKey(options.storageKey, options.filterStorageScope)
        );
        if (!stored || stored.v !== CT.PREFERENCES_VERSION || typeof stored !== "object") {
            return null;
        }
        return stored;
    };

    CT.preferencesSaveView = function (options, view) {
        if (!options || !options.storageKey) {
            return;
        }
        CT.preferencesStorageFor(options).set(
            CT.viewStorageKey(options.storageKey, options.filterStorageScope),
            view
        );
    };

    CT.sortableColumnNames = function (columns) {
        const names = new Set();
        (columns || []).forEach(function (col) {
            if (col && col.name && col.features && col.features.sort && !col.hidden) {
                names.add(col.name);
            }
        });
        return names;
    };

    /** Keep only sort tokens KViews can apply on the current sortable columns. */
    CT.sanitizeSort = function (sort, columns) {
        const allowed = CT.sortableColumnNames(columns);
        const parts = [];
        String(sort == null ? "" : sort)
            .split(",")
            .forEach(function (part) {
                const match = /^(-*)([A-Za-z0-9_-]+)$/.exec(String(part).trim());
                if (!match || !allowed.has(match[2])) {
                    return;
                }
                parts.push((match[1].length ? "-" : "") + match[2]);
            });
        return parts.join(",");
    };

    CT.collectionSort = function (instance) {
        const params = instance && instance.url && instance.url.parameters;
        if (!params || params.sort == null || params.sort === "") {
            return "";
        }
        return String(params.sort);
    };

    /** @returns {"asc"|"desc"|null} */
    CT.sortDirectionForField = function (sort, field) {
        const parts = String(sort || "").split(",");
        for (let i = 0; i < parts.length; i++) {
            const match = /^(-*)([A-Za-z0-9_-]+)$/.exec(parts[i].trim());
            if (!match || match[2] !== field) {
                continue;
            }
            return match[1].length ? "desc" : "asc";
        }
        return null;
    };

    /**
     * Header icons follow the sort string KViews will send.
     * sortdir matches KViews' click cycle: "up" = asc, "down" = desc, absent = unsorted.
     */
    CT.syncSortIndicators = function ($root, sort) {
        if (!$root || !$root.length) {
            return;
        }
        $root.find("[data-sortfld]").each(function () {
            const $lnk = $(this);
            const field = $lnk.attr("data-sortfld");
            const dir = CT.sortDirectionForField(sort, field);
            const $up = $lnk.find(".sort-up");
            const $down = $lnk.find(".sort-down");
            const $def = $lnk.find(".sort-default");
            if (dir === "asc") {
                $lnk.data("sortdir", "up");
                $up.show();
                $down.hide();
                $def.hide();
            } else if (dir === "desc") {
                $lnk.data("sortdir", "down");
                $up.hide();
                $down.show();
                $def.hide();
            } else {
                $lnk.removeData("sortdir");
                $up.hide();
                $down.hide();
                $def.show();
            }
        });
    };

    CT.applySavedPageSize = function ($footer, options, pageSize) {
        if (!$footer || !$footer.length || pageSize == null) {
            return false;
        }
        const size = String(pageSize);
        if (!/^\d+$/.test(size) || size === "0") {
            return false;
        }
        const allowed = (options.pagingPageSizes || []).map(function (n) {
            return String(n);
        });
        if (allowed.length && allowed.indexOf(size) < 0) {
            return false;
        }
        const $sel = $footer.find("select.pagesize");
        if (!$sel.length) {
            return false;
        }
        $sel.val(size);
        $footer.find(".pages").attr("data-pagesize", size);
        return true;
    };

    CT.applySavedOffset = function (instance, offset) {
        if (!instance || offset == null || !/^\d+$/.test(String(offset))) {
            return;
        }
        if (typeof instance.setOffset === "function") {
            instance.setOffset(String(offset));
            return;
        }
        instance.offset = String(offset);
    };

    CT.applySavedSort = function (instance, options, saved) {
        if (!saved || saved.sort == null || !options || !options.features || !options.features.sorting) {
            return;
        }
        const params = instance && instance.url && instance.url.parameters;
        if (!params) {
            return;
        }
        const sort = CT.sanitizeSort(saved.sort, options.columns);
        if (sort) {
            params.sort = sort;
        } else {
            delete params.sort;
        }
    };

    CT.persistViewState = function (instance, options, $table) {
        if (!options || !options.storageKey || !instance || !options.features) {
            return;
        }
        const sorting = !!options.features.sorting;
        const paging = !!options.features.paging;
        if (!sorting && !paging) {
            return;
        }
        const current = CT.preferencesLoadView(options) || {};
        const next = { v: CT.PREFERENCES_VERSION };
        if (sorting) {
            const params = instance.url && instance.url.parameters;
            if (params && Object.prototype.hasOwnProperty.call(params, "sort")) {
                next.sort = CT.sanitizeSort(params.sort, options.columns);
            } else if (typeof current.sort === "string") {
                next.sort = current.sort;
            } else {
                next.sort = "";
            }
        }
        if (paging) {
            const size = $table && $table.length ? $table.find("select.pagesize").val() : null;
            const allowed = (options.pagingPageSizes || []).map(function (n) {
                return String(n);
            });
            if (
                size != null &&
                /^\d+$/.test(String(size)) &&
                String(size) !== "0" &&
                (!allowed.length || allowed.indexOf(String(size)) >= 0)
            ) {
                next.pageSize = Number(size);
            } else if (current.pageSize != null) {
                next.pageSize = current.pageSize;
            }
            const offset = instance.offset != null ? String(instance.offset) : "0";
            next.offset = /^\d+$/.test(offset) ? Number(offset) : 0;
        }
        CT.preferencesSaveView(options, next);
    };

    CT.bindViewPersistence = function (instance, options, $table) {
        if (!instance || typeof instance.on !== "function") {
            return;
        }
        if (!options || !options.storageKey || !options.features) {
            return;
        }
        if (!options.features.sorting && !options.features.paging) {
            return;
        }
        instance.on("load", function () {
            CT.persistViewState(instance, options, $table);
            if (options.features.sorting) {
                CT.syncSortIndicators($table, CT.collectionSort(instance));
            }
        });
    };

    CT.reorderColumns = function (columns, orderedVisibleNames) {
        const byName = new Map();
        const schemaHidden = [];
        const pinned = [];
        (columns || []).forEach(function (col, i) {
            if (col && col.hidden) {
                schemaHidden.push({ col: col, index: i });
                return;
            }
            if (col && col.selection) {
                pinned.push(col);
                return;
            }
            if (col && col.name) {
                byName.set(col.name, col);
            }
        });
        const visible = [];
        (orderedVisibleNames || []).forEach(function (name) {
            if (byName.has(name)) {
                visible.push(byName.get(name));
                byName.delete(name);
            }
        });
        byName.forEach(function (col) {
            visible.push(col);
        });
        const result = pinned.concat(visible);
        schemaHidden.forEach(function (entry) {
            result.splice(Math.min(entry.index, result.length), 0, entry.col);
        });
        return result;
    };

    CT.columnDefaultUserHidden = function (col) {
        return !!(col && col.defaultHidden && !col.locked && !col.hidden);
    };

    CT.mergeLayoutIntoColumns = function (columns, layout) {
        const list = (columns || []).slice();
        list.forEach(function (col) {
            if (col && !col.hidden) {
                col.userHidden = CT.columnDefaultUserHidden(col);
            }
        });
        const visible = CT.chooserColumns(list);
        const byName = new Map(
            visible.map(function (col) {
                return [col.name, col];
            })
        );
        const orderedNames = [];
        const used = new Set();
        const saved = layout && Array.isArray(layout.columns) ? layout.columns : [];
        saved.forEach(function (entry) {
            if (!entry || !entry.name || !byName.has(entry.name)) {
                return;
            }
            const col = byName.get(entry.name);
            col.userHidden = !!entry.hidden && !col.locked;
            orderedNames.push(entry.name);
            used.add(entry.name);
        });
        visible.forEach(function (col) {
            if (!used.has(col.name)) {
                orderedNames.push(col.name);
            }
        });
        const merged = CT.reorderColumns(list, orderedNames);
        const chooser = CT.chooserColumns(merged);
        if (chooser.length && chooser.every(function (col) { return col.userHidden; })) {
            const unlock = chooser.find(function (col) { return !col.locked; }) || chooser[0];
            unlock.userHidden = false;
        }
        return merged;
    };

    CT.applyLayoutToRow = function ($row, columns) {
        if (!$row || !$row.length) {
            return;
        }
        const chooser = CT.chooserColumns(columns);
        const order = chooser.map(function (col) {
            return col.name;
        });
        const hidden = {};
        chooser.forEach(function (col) {
            if (col.userHidden) {
                hidden[col.name] = true;
            }
        });
        const $action = $row.children(".kgrid-row-actions");
        const byName = {};
        $row.children("[data-name]").each(function () {
            byName[this.getAttribute("data-name")] = this;
        });
        order.forEach(function (name) {
            const el = byName[name];
            if (!el) {
                return;
            }
            if ($action.length) {
                $(el).insertBefore($action);
            } else {
                $row.append(el);
            }
            el.classList.toggle("kgrid-user-hidden", !!hidden[name]);
        });
    };

    CT.applyLayoutToDom = function ($table, columns, options) {
        if (!$table || !$table.length) {
            return;
        }
        const $rows = $table.find(
            ".thead-labels tr, .thead-filters tr, .before-main-tbody tr, .main-tbody tr, .after-main-tbody tr"
        );
        $rows.each(function () {
            CT.applyLayoutToRow($(this), columns);
        });
        const $bar = $table.prevAll(".kgrid-filter-bar").first();
        if ($bar.length) {
            CT.applyLayoutToRow($bar, columns);
        }
        const visible = CT.layoutVisibleColumns(columns);
        const hasActions = $table.find(".kgrid-row-actions").length > 0;
        CT.syncActionColumnColgroup($table, visible.length, hasActions, options, visible);
        CT.syncSpanningCells($table, CT.participatingColumnCount(columns, hasActions));
    };

    CT.refreshCollectionTemplate = function (api, options) {
        if (!api || !api.instance || typeof CT.fillDataRow !== "function") {
            return;
        }
        const KViews = CT.getKViews(options && options.kviews);
        if (!KViews || typeof KViews.template !== "function") {
            return;
        }
        const $tr = $("<tr>");
        if (options.dataRowAttrs && CT.isPlainObject(options.dataRowAttrs)) {
            Object.keys(options.dataRowAttrs).forEach(function (attr) {
                $tr.attr(attr, options.dataRowAttrs[attr]);
            });
        }
        CT.fillDataRow($tr, options);
        const html = $("<div>").append($tr).html();
        const compiled = KViews.template(html);
        api.instance.template = compiled;
        (api.instance.items || []).forEach(function (item) {
            (item.views || []).forEach(function (view) {
                view.template = compiled;
            });
        });
    };

    CT.setupFilterPersistence = function (form, options) {
        if (!form || !options || !options.storageKey) {
            return;
        }
        if (!options.features || !options.features.filtering) {
            return;
        }
        $(form)
            .off("submit.kgridFilterPrefs")
            .on("submit.kgridFilterPrefs", function () {
                CT.preferencesSaveFilters(options, CT.readUserFilters(form, options.columns));
            });
    };

    CT.applyColumnLayout = function (api, options, layout) {
        options.columns = CT.mergeLayoutIntoColumns(options.columns, layout);
        const $table = api.$host.find("table").first();
        CT.applyLayoutToDom($table, options.columns, options);
        CT.refreshCollectionTemplate(api, options);
        if (typeof CT.renderColumnChooserPanel === "function") {
            const $panel = api.$host.find(".kgrid-column-chooser-panel");
            if ($panel.length) {
                CT.renderColumnChooserPanel($panel, options, api);
            }
        }
        return CT.layoutFromColumns(options.columns);
    };
})(window.KGrid);


/* --- csv-export.js --- */
/**
 * dbAPI CSV export from the column chooser.
 * Full export keeps the collection query (filters, sort, include).
 * Visible export sends fields[type] for the columns on screen and drops include,
 * so related resources are not appended in full.
 */
(function (CT) {
    CT.csvExportFields = function (columns) {
        return CT.layoutVisibleColumns(columns)
            .filter(function (col) {
                return (
                    col &&
                    col.name &&
                    !col.selection &&
                    col.name !== CT.SELECTION_COLUMN_NAME &&
                    col.export !== false
                );
            })
            .map(function (col) {
                return typeof col.exportField === "string" && col.exportField
                    ? col.exportField
                    : col.name;
            });
    };

    /**
     * @param {string} href collection URL (relative or absolute)
     * @param {{ type: string, mode: "all"|"visible", fields?: string[], limit?: number }} spec
     * @returns {string} same shape as href (path+query, or absolute)
     */
    CT.buildCsvExportUrl = function (href, spec) {
        const parsed = new window.URL(href, "http://kgrid.local");
        const type = spec && spec.type;
        const limit = spec && spec.limit != null ? spec.limit : 10000;
        parsed.searchParams.set("format", "csv");
        parsed.searchParams.set("includetablehead", "true");
        if (type) {
            parsed.searchParams.set("page[" + type + "][limit]", String(limit));
            parsed.searchParams.set("page[" + type + "][offset]", "0");
        }
        const dropFields = [];
        parsed.searchParams.forEach(function (_value, key) {
            if (key.indexOf("fields[") === 0) {
                dropFields.push(key);
            }
        });
        dropFields.forEach(function (key) {
            parsed.searchParams.delete(key);
        });
        if (spec && spec.mode === "visible") {
            parsed.searchParams.delete("include");
            if (type && spec.fields && spec.fields.length) {
                parsed.searchParams.set("fields[" + type + "]", spec.fields.join(","));
            }
        }
        if (/^https?:\/\//i.test(href)) {
            return parsed.toString();
        }
        return parsed.pathname + parsed.search;
    };

    CT.resolveApiUrl = function (href, kviews) {
        if (href == null || href === "") {
            return href;
        }
        const s = String(href);
        if (/^https?:\/\//i.test(s) || s.startsWith("//")) {
            return s;
        }
        const base = (kviews && (kviews.baseUrl || kviews.basePath)) || "";
        if (!base) {
            return s;
        }
        const baseNorm = String(base).replace(/\/+$/, "");
        const pathNorm = s.replace(/^\/+/, "");
        return pathNorm ? baseNorm + "/" + pathNorm : baseNorm + "/";
    };

    function csvErrorMessage(response, data) {
        const err = data && data.errors && data.errors[0];
        const text = err && (err.detail || err.title || err.message);
        if (text) {
            return String(text);
        }
        if (data && data.error) {
            return String(data.error);
        }
        return "CSV export failed (" + response.status + ")";
    }

    CT.downloadCsv = function (options, api, mode) {
        const instance = api && api.instance;
        const href =
            instance && instance.url && instance.url.toString ? instance.url.toString() : "";
        if (!href) {
            return Promise.reject(new Error("CSV export requires a collection URL"));
        }
        const type = options && options.type;
        if (!type) {
            return Promise.reject(new Error("CSV export requires a resource type"));
        }
        const fields = mode === "visible" ? CT.csvExportFields(options.columns) : null;
        if (mode === "visible" && (!fields || !fields.length)) {
            return Promise.reject(new Error("No visible columns to export"));
        }
        const built = CT.buildCsvExportUrl(href, {
            type: type,
            mode: mode === "visible" ? "visible" : "all",
            fields: fields,
            limit: options.csvExportLimit,
        });
        const requestUrl = CT.resolveApiUrl(built, CT.getKViews(options.kviews));
        return window.fetch(requestUrl).then(function (response) {
            if (!response.ok) {
                return response
                    .json()
                    .catch(function () {
                        return null;
                    })
                    .then(function (data) {
                        throw new Error(csvErrorMessage(response, data));
                    });
            }
            return response.blob().then(function (blob) {
                const link = document.createElement("a");
                const objectUrl = window.URL.createObjectURL(blob);
                link.href = objectUrl;
                link.download = options.csvFileName || type + ".csv";
                document.body.appendChild(link);
                link.click();
                link.remove();
                window.URL.revokeObjectURL(objectUrl);
            });
        });
    };
})(window.KGrid);


/* --- column-chooser.js --- */
/**
 * Column chooser: checkbox visibility + HTML5 drag reorder.
 */
(function (CT) {
    function layoutFromPanel($panel) {
        const columns = [];
        $panel.find(".kgrid-column-chooser-list li[data-name]").each(function () {
            const name = this.getAttribute("data-name");
            const checked = $(this).find("input[type='checkbox']").prop("checked");
            columns.push({ name: name, hidden: !checked });
        });
        return { v: CT.PREFERENCES_VERSION, columns: columns };
    }

    function visibleCount(layout) {
        return layout.columns.filter(function (c) {
            return !c.hidden;
        }).length;
    }

    function bindCsvExport($panel, options, api) {
        $panel
            .off("click.kgridCsv")
            .on("click.kgridCsv", ".kgrid-csv-export-visible, .kgrid-csv-export-all", function () {
                const button = this;
                const mode = button.classList.contains("kgrid-csv-export-visible") ? "visible" : "all";
                button.disabled = true;
                Promise.resolve(CT.downloadCsv(options, api, mode))
                    .catch(function (err) {
                        CT.onError(err);
                    })
                    .finally(function () {
                        button.disabled = false;
                    });
            });
    }

    CT.renderColumnChooserPanel = function ($panel, options, api) {
        $panel.empty();
        const chooser = !!(options.features && options.features.columnChooser);
        const csv = !!(options.features && options.features.csvExport);
        if (csv) {
            const $export = $("<div>").addClass("kgrid-column-chooser-export").appendTo($panel);
            $("<button>")
                .attr("type", "button")
                .addClass("btn btn-sm btn-outline-secondary kgrid-csv-export-visible")
                .text(options.csvExportVisibleLabel || "Export CSV — visible fields")
                .appendTo($export);
            $("<button>")
                .attr("type", "button")
                .addClass("btn btn-sm btn-outline-secondary kgrid-csv-export-all")
                .text(options.csvExportAllLabel || "Export CSV — all fields")
                .appendTo($export);
            bindCsvExport($panel, options, api);
        }
        if (!chooser) {
            return;
        }
        const $list = $("<ul>").addClass("kgrid-column-chooser-list").appendTo($panel);
        CT.chooserColumns(options.columns).forEach(function (col) {
            const $li = $("<li>")
                .attr("draggable", "true")
                .attr("data-name", col.name)
                .appendTo($list);
            $("<span>")
                .addClass("kgrid-column-chooser-handle")
                .attr("aria-hidden", "true")
                .text("⋮⋮")
                .appendTo($li);
            const $label = $("<label>").appendTo($li);
            const $cb = $("<input>")
                .attr("type", "checkbox")
                .prop("checked", !col.userHidden)
                .appendTo($label);
            if (col.locked) {
                $cb.prop("disabled", true).attr("title", "This column cannot be hidden");
            }
            $label.append(document.createTextNode(" " + (col.label || col.name)));
        });
        $("<button>")
            .attr("type", "button")
            .addClass("btn btn-sm btn-outline-secondary kgrid-column-chooser-reset")
            .text(options.columnChooserResetLabel || "Reset columns")
            .appendTo($panel);

        $panel
            .off("change.kgridChooser")
            .on("change.kgridChooser", "input[type='checkbox']", function () {
                const layout = layoutFromPanel($panel);
                if (visibleCount(layout) < 1) {
                    this.checked = true;
                    return;
                }
                api.setLayout(layout);
            });

        $panel
            .off("click.kgridChooserReset")
            .on("click.kgridChooserReset", ".kgrid-column-chooser-reset", function () {
                api.resetLayout();
            });

        let dragEl = null;
        $list.off(".kgridChooserDrag");
        $list.on("dragstart.kgridChooserDrag", "li", function (e) {
            dragEl = this;
            $(this).addClass("kgrid-column-chooser-dragging");
            if (e.originalEvent && e.originalEvent.dataTransfer) {
                e.originalEvent.dataTransfer.effectAllowed = "move";
                e.originalEvent.dataTransfer.setData("text/plain", this.getAttribute("data-name"));
            }
        });
        $list.on("dragend.kgridChooserDrag", "li", function () {
            $(this).removeClass("kgrid-column-chooser-dragging");
            dragEl = null;
        });
        $list.on("dragover.kgridChooserDrag", "li", function (e) {
            e.preventDefault();
            if (!dragEl || dragEl === this) {
                return;
            }
            const rect = this.getBoundingClientRect();
            const mid = rect.top + rect.height / 2;
            const clientY = e.originalEvent ? e.originalEvent.clientY : 0;
            if (clientY < mid) {
                this.parentNode.insertBefore(dragEl, this);
            } else {
                this.parentNode.insertBefore(dragEl, this.nextSibling);
            }
        });
        $list.on("drop.kgridChooserDrag", "li", function (e) {
            e.preventDefault();
            api.setLayout(layoutFromPanel($panel));
        });
    };

    CT.setupColumnChooser = function ($host, options, api) {
        const chooser = !!(options.features && options.features.columnChooser);
        const csv = !!(options.features && options.features.csvExport);
        if (!chooser && !csv) {
            return;
        }
        const $shell = CT.getTableInteractionHost($host);
        $shell.find(".kgrid-column-chooser").remove();
        const $th = $shell.find(".thead-labels th.kgrid-row-actions").first();
        if (!$th.length) {
            return;
        }
        $shell.attr("data-has-column-chooser", "true");
        const label = options.columnChooserLabel || "Columns";
        const $wrap = $("<div>").addClass("kgrid-column-chooser");
        const $btn = $("<button>")
            .attr("type", "button")
            .addClass("kgrid-column-chooser-toggle btn btn-sm btn-outline-secondary")
            .attr("title", label)
            .attr("aria-label", label)
            .attr("aria-expanded", "false")
            .attr("aria-haspopup", "true")
            .html('<i class="fas fa-cog" aria-hidden="true"></i>');
        const $panel = $("<div>")
            .addClass("kgrid-column-chooser-panel")
            .attr("hidden", "hidden");
        $wrap.append($btn, $panel);
        $th.append($wrap);
        CT.renderColumnChooserPanel($panel, options, api);

        function clearPanelPosition() {
            $panel.css({ top: "", left: "", right: "", position: "", zIndex: "" });
        }

        function placePanel() {
            const rect = $btn[0].getBoundingClientRect();
            $panel.css({
                position: "fixed",
                top: Math.round(rect.bottom + 2) + "px",
                left: "auto",
                right: Math.round(window.innerWidth - rect.right) + "px",
                zIndex: 1055,
            });
        }

        function close() {
            $panel.attr("hidden", "hidden");
            $btn.attr("aria-expanded", "false");
            clearPanelPosition();
        }

        function open() {
            $panel.removeAttr("hidden");
            $btn.attr("aria-expanded", "true");
            // Escape overflow:hidden / overflow:auto ancestors (same pattern as row-actions kebab).
            placePanel();
        }

        $btn.on("click", function (e) {
            e.stopPropagation();
            if (!$panel.attr("hidden")) {
                close();
            } else {
                open();
            }
        });

        // Keep panel under the gear while the page scrolls/resizes.
        const ns = "kgridChooser" + CT.uuid();
        $(window).on("scroll." + ns + " resize." + ns, function () {
            if ($panel.attr("hidden")) {
                return;
            }
            placePanel();
        });
        $(document).on("pointerdown." + ns, function (e) {
            if (!document.body.contains($wrap[0])) {
                $(document).off("." + ns);
                $(window).off("." + ns);
                return;
            }
            if (!$wrap[0].contains(e.target)) {
                close();
            }
        });
    };
})(window.KGrid);


/* --- selection.js --- */
/**
 * Row selection. features.selection adds a leading checkbox column.
 * The header checkbox toggles every row on the current page.
 * Ids stay selected across filter, sort, and paging.
 */
(function (CT) {
    CT.SELECTION_COLUMN_NAME = "__select";

    CT.selectionEnabled = function (options) {
        return !!(options && options.features && options.features.selection);
    };

    CT.installSelectionColumn = function (options) {
        if (!CT.selectionEnabled(options)) {
            return options;
        }
        options.columns = options.columns || [];
        if (options.columns.some(function (col) { return col && col.selection; })) {
            return options;
        }
        const rowLabel = options.selectionRowLabel || "Select row";
        options.columns.unshift({
            name: CT.SELECTION_COLUMN_NAME,
            label: "",
            selection: true,
            locked: true,
            class: "kgrid-select",
            attrs: { width: 40 },
            features: { create: false, update: false, filter: false, sort: false },
            display: {
                template:
                    '<input type="checkbox" class="form-check-input kgrid-select-row" aria-label="' +
                    rowLabel +
                    '">',
                events: [],
            },
        });
        if (!options.selectedRows) {
            options.selectedRows = new Map();
        }
        return options;
    };

    CT.selectionId = function (item) {
        if (!item) {
            return "";
        }
        if (item.id != null && item.id !== "") {
            return String(item.id);
        }
        if (item.attributes && item.attributes.id != null && item.attributes.id !== "") {
            return String(item.attributes.id);
        }
        return "";
    };

    CT.selectionItem = function ($row) {
        if (!$row || !$row.length) {
            return null;
        }
        const direct = $row.data("instance");
        if (direct && (direct.id != null || direct.attributes)) {
            return direct;
        }
        const nested = $row.find("[data-type=item]").first().data("instance");
        return nested || null;
    };

    CT.visibleSelectionRows = function ($table) {
        return $table.find("tbody.main-tbody > tr").filter(function () {
            return $(this).find(".cell-content .kgrid-select-row").length > 0;
        });
    };

    CT.selectionRecord = function (options, item, $row) {
        const id = CT.selectionId(item);
        const record = { id: id };
        const metaFn = options.selection && options.selection.meta;
        if (typeof metaFn === "function") {
            const extra = metaFn(item, $row);
            if (extra && typeof extra === "object") {
                Object.keys(extra).forEach(function (key) {
                    if (key !== "id") {
                        record[key] = extra[key];
                    }
                });
            }
        }
        return record;
    };

    CT.selectionApply = function (options, $row, on, item) {
        const rowItem = item || CT.selectionItem($row);
        const id = CT.selectionId(rowItem);
        if (!id) {
            return;
        }
        const store = options.selectedRows;
        if (on) {
            store.set(id, CT.selectionRecord(options, rowItem, $row));
        } else {
            store.delete(id);
        }
        $row.find(".kgrid-select-row").prop("checked", !!on);
    };

    CT.paintSelectionToggle = function ($table) {
        const $rows = CT.visibleSelectionRows($table);
        let total = 0;
        let on = 0;
        $rows.each(function () {
            total += 1;
            if ($(this).find(".cell-content .kgrid-select-row").prop("checked")) {
                on += 1;
            }
        });
        $table.find(".kgrid-select-all").each(function () {
            this.checked = total > 0 && on === total;
            this.indeterminate = on > 0 && on < total;
        });
    };

    CT.syncSelectionDom = function (options, $table) {
        const store = options.selectedRows;
        CT.visibleSelectionRows($table).each(function () {
            const $row = $(this);
            const id = CT.selectionId(CT.selectionItem($row));
            $row.find(".kgrid-select-row").prop("checked", !!(id && store.has(id)));
        });
        CT.paintSelectionToggle($table);
    };

    CT.toggleSelection = function (options, $table, force) {
        const $rows = CT.visibleSelectionRows($table);
        let on = force;
        if (typeof on !== "boolean") {
            let total = 0;
            let checked = 0;
            $rows.each(function () {
                total += 1;
                if ($(this).find(".cell-content .kgrid-select-row").prop("checked")) {
                    checked += 1;
                }
            });
            on = !(total > 0 && checked === total);
        }
        $rows.each(function () {
            CT.selectionApply(options, $(this), on);
        });
        CT.paintSelectionToggle($table);
        return on;
    };

    CT.bindSelectionRow = function (item, view, table, options) {
        if (!CT.selectionEnabled(options) || !view || !view.el) {
            return;
        }
        const $row = view.el;
        const $table = $(table);
        $row.find(".kgrid-select-row").off("change.kgridSelect").on("change.kgridSelect", function () {
            CT.selectionApply(options, $row, this.checked, item);
            CT.paintSelectionToggle($table);
        });
        const id = CT.selectionId(item);
        const on = !!(id && options.selectedRows && options.selectedRows.has(id));
        $row.find(".kgrid-select-row").prop("checked", on);
        if (on) {
            options.selectedRows.set(id, CT.selectionRecord(options, item, $row));
        }
        CT.paintSelectionToggle($table);
    };

    CT.bindSelection = function (api, options, $table) {
        if (!options.selectedRows) {
            options.selectedRows = new Map();
        }
        api.selected = options.selectedRows;
        api.getSelection = function () {
            return Array.from(options.selectedRows.values());
        };
        api.clearSelection = function () {
            options.selectedRows.clear();
            CT.syncSelectionDom(options, $table);
            return api;
        };
        api.toggleAll = function (force) {
            CT.toggleSelection(options, $table, force);
            return api.getSelection();
        };
        api.syncSelection = function () {
            CT.syncSelectionDom(options, $table);
            return api;
        };
        $table.find(".kgrid-select-all").off("change.kgridSelect").on("change.kgridSelect", function () {
            CT.toggleSelection(options, $table, this.checked);
        });
        return api;
    };
})(window.KGrid);


/* --- init.js --- */
(function (CT) {
    /**
     * Initialize a KGrid table inside a host element (DOM node or jQuery).
     * The host may be an empty element; KGrid builds the table DOM when none is present.
     *
     * @param {Element|JQuery} host
     * @param {Object} opts table configuration
     * @returns {Promise<KGridTable>} API: instance, filterForm, setInteraction, …
     */
    CT.init = async function (host, opts) {
        const $host = CT.resolveHostElement(host);
        const options = { ...CT.protoOptions, ...opts };
        const table = CT.mountTableShell($host, options);
        CT.log("table config options", options);

        const initialInteraction = CT.resolveDefaultInteraction(options);
        CT.applyInteraction($host, initialInteraction);

        const api = {
            $host,
            instance: null,
            filterForm: null,
            find(sel) {
                return $host.find(sel);
            },
            setInteraction(mode, overrides) {
                CT.applyInteraction($host, mode, overrides);
                return api;
            },
            getInteraction() {
                const mode = CT.getTableInteractionHost($host).attr("data-interaction");
                return mode === "edit" ? "edit" : "view";
            },
            /** @deprecated prefer setInteraction('edit'|'view') */
            setEditMode(editMode) {
                if (typeof editMode !== "boolean") {
                    throw new TypeError(
                        "setEditMode(editMode) expects a boolean (true = edit, false = view)"
                    );
                }
                return api.setInteraction(editMode ? "edit" : "view");
            },
            /**
             * @deprecated prefer setInteraction('edit'|'view')
             * Boolean: true = edit, false = view. No arg / Event: toggle.
             */
            toggleEditMode(editMode) {
                if (
                    editMode != null &&
                    typeof editMode === "object" &&
                    typeof editMode.preventDefault === "function"
                ) {
                    editMode = undefined;
                }
                if (typeof editMode === "boolean") {
                    return api.setInteraction(editMode ? "edit" : "view");
                }
                return api.setInteraction(api.getInteraction() === "edit" ? "view" : "edit");
            },
            getLayout() {
                return CT.layoutFromColumns(options.columns);
            },
            setLayout(layout) {
                CT.applyColumnLayout(api, options, layout);
                CT.preferencesSaveLayout(options, api.getLayout());
                return api.getLayout();
            },
            resetLayout() {
                const byName = new Map();
                options.columns.forEach(function (col) {
                    if (col && col.name) {
                        byName.set(col.name, col);
                    }
                });
                options.columns = schemaOrder
                    .map(function (name) {
                        return byName.get(name);
                    })
                    .filter(Boolean);
                CT.preferencesSaveLayout(options, null);
                CT.applyColumnLayout(api, options, null);
                return api.getLayout();
            },
        };

        CT.installSelectionColumn(options);
        options.columns = (options.columns || []).map((col) => CT.normalizeColumnConfig(col));
        const schemaOrder = options.columns.map(function (col) {
            return col.name;
        });
        options.columns = CT.mergeLayoutIntoColumns(
            options.columns,
            CT.preferencesLoadLayout(options)
        );

        const handlers = options.handlers ?? {};
        delete options.handlers;
        if (typeof options.onClone === "string") {
            const fn =
                handlers[options.onClone] ||
                (options.functions && options.functions[options.onClone]);
            if (!fn || typeof fn !== "function") {
                throw new Error(
                    "onClone handler " + options.onClone + " not found or is not a function"
                );
            }
            options.onClone = fn;
        }
        CT.resolveRowActions(options, handlers);
        {
            const ra = options._resolvedRowActions;
            CT.getTableInteractionHost($host).attr(
                "data-has-row-menu",
                ra && ra.menuItems && ra.menuItems.length ? "true" : "false"
            );
        }
        options.columns.forEach((col) => {
            ["insert", "update", "display"].forEach((mode) => {
                const events = col[mode].events;
                if (!events || !Array.isArray(events)) {
                    throw new Error("Column " + col.name + " events are not an array");
                }
                events.forEach((event) => {
                    if (typeof event.callback === "string") {
                        const fn =
                            handlers[event.callback] ||
                            (options.functions && options.functions[event.callback]);
                        if (!fn || typeof fn !== "function") {
                            throw new Error(
                                "Event callback function " +
                                    event.callback +
                                    " not found for column " +
                                    col.name +
                                    " or is not a function"
                            );
                        }
                        event.callback = fn;
                    } else if (typeof event.callback !== "function") {
                        throw new Error(
                            "Event callback must be a function for column " + col.name
                        );
                    }
                });
            });
            const display = col.display;
            if (display && display.events && Array.isArray(display.events)) {
                display.events.forEach((event) => {
                    if (typeof event.callback === "string") {
                        const fn =
                            handlers[event.callback] ||
                            (options.functions && options.functions[event.callback]);
                        if (fn && typeof fn === "function") {
                            event.callback = fn;
                        }
                    }
                });
            }
        });

        const colMap = new Map();
        options.columns.forEach((col) => {
            colMap.set(col.name, col);
        });

        const labelsRow = CT.setupLabelsHeader(table.find(".thead-labels"), options);

        const hasActionColumn = CT.hasActionColumn(options);
        const layoutCols = CT.layoutVisibleColumns(options.columns);
        const visibleColumnsCount = CT.participatingColumnCount(options.columns, hasActionColumn);
        CT.syncActionColumnColgroup(
            table,
            layoutCols.length,
            hasActionColumn,
            options,
            layoutCols
        );

        const filterForm = options.filterForm ?? CT.setupFilterHeader(table, options);

        let pagingFooter;
        const savedView =
            options.storageKey &&
            options.features &&
            (options.features.sorting || options.features.paging)
                ? CT.preferencesLoadView(options)
                : null;
        if (options.features && options.features.paging) {
            pagingFooter = CT.setupPagingFooter(
                table.find(".paging-footer"),
                options,
                visibleColumnsCount
            );
            if (savedView) {
                CT.applySavedPageSize(pagingFooter, options, savedView.pageSize);
            }
        } else {
            pagingFooter = null;
            table.find(".paging-footer").remove();
        }

        const noDataTbody = CT.setupNoDataTbody(
            table.find(".no-data-tbody"),
            options,
            visibleColumnsCount
        );

        if (options.features && options.features.create) {
            CT.setupNewRecordForm(table, options, api);
        }

        api.filterForm = new CT.FilterForm(filterForm);
        const dataBody = CT.setupDataBody(
            table.find(".main-tbody"),
            options,
            labelsRow,
            filterForm,
            pagingFooter,
            noDataTbody
        );

        const KViewOptions = {
            dontload: true,
            setAttrAsId: options.setAttrAsId ?? false,
            itemListeners: {
                afterrender: (item) =>
                    CT.setupEvents(item, api.find("table"), options, colMap),
            },
        };

        const KViews = CT.getKViews(options.kviews);
        if (!KViews) {
            throw new Error(CT.KVIEWS_MISSING_MSG);
        }
        api.instance = await KViews.createCollectionInstance(dataBody, KViewOptions);

        if (options.url) {
            api.instance.setUrl(options.url);
            if (options.deleteUrl) {
                CT.log("set deleteUrl", options.deleteUrl);
                api.instance.setUrl(options.deleteUrl, "delete");
            }
            if (options.updateUrl) {
                CT.log("set updateUrl", options.updateUrl);
                api.instance.setUrl(options.updateUrl, "update");
            }
            const insertBase = options.insertUrl || options.url;
            const insertTarget = options.onDuplicate
                ? CT.applyOnDuplicateToUrl(insertBase, options.onDuplicate)
                : options.insertUrl;
            if (insertTarget) {
                api.instance.setUrl(insertTarget, "insert");
            }
            if (savedView && options.features && options.features.sorting) {
                CT.applySavedSort(api.instance, options, savedView);
            }
            if (savedView && options.features && options.features.paging) {
                CT.applySavedOffset(api.instance, savedView.offset);
            }
        }
        if (options.features && options.features.sorting) {
            CT.syncSortIndicators(table, CT.collectionSort(api.instance));
        }
        CT.bindViewPersistence(api.instance, options, table);

        CT.setupDefaultFilters(filterForm, options, api.instance, { skipInitSubmit: true });
        const filterFormEl = filterForm && (filterForm.jquery ? filterForm[0] : filterForm);
        CT.applyUserFilters(
            filterFormEl,
            options.columns,
            CT.preferencesLoadFilters(options)
        );
        CT.ensureUrlFiltersOnForm(filterFormEl, api.instance);
        CT.setupFilterPersistence(filterFormEl, options);
        CT.setupColumnChooser($host, options, api);
        if (CT.selectionEnabled(options)) {
            CT.bindSelection(api, options, table);
        }

        if (options.url) {
            try {
                if (options.features && options.features.filtering && filterFormEl) {
                    CT.syncFormFiltersToCollectionUrl(filterFormEl, api.instance);
                }
                await api.instance.loadFromRemote();
            } catch (error) {
                CT.onError(error);
            }
        } else if (options.data && options.data.constructor === Array) {
            const dataCopy = options.data.map((item) => ({ attributes: item }));
            api.instance.loadFromData(dataCopy);
        } else {
            throw new Error("Invalid data: missing datasource url or data for table");
        }

        return api;
    };
})(window.KGrid);

