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
