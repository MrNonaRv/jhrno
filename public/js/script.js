$(document).ready(function () {

    let additionFieldCount  = 0;
    let deductionFieldCount = 0;

    // ── Number formatter ───────────────────────────────────────────────────
    function fmt(n) {
        if (n === null || n === undefined || n === '' || parseFloat(n) === 0) return '0.00';
        const num = parseFloat(String(n).replace(/,/g, ''));
        if (isNaN(num)) return '0.00';
        return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function rawNum(s) {
        if (s === null || s === undefined || s === '') return 0;
        const num = parseFloat(String(s).replace(/,/g, ''));
        return isNaN(num) ? 0 : num;
    }

    // ── Orientation toggle ─────────────────────────────────────────────────
    function setOrientation(o) {
        const m = '0.4in 0.3in 0.3in 0.3in';
        document.getElementById('printOrientationStyle').textContent =
            '@page { size: letter ' + o + '; margin: ' + m + '; }';
        $('#btnPortrait').toggleClass('active', o === 'portrait');
        $('#btnLandscape').toggleClass('active', o === 'landscape');
    }
    $('#btnPortrait').click(function ()  { setOrientation('portrait');  });
    $('#btnLandscape').click(function () { setOrientation('landscape'); });
    $('#printTableBtn').click(function () { window.print(); });

    // ── Calculate table footer totals ──────────────────────────────────────
    function calculateFooterTotals(tableId) {
        const table = $('#' + tableId);
        const tfoot = table.find('tfoot');
        if (tfoot.length === 0) return;
        
        const totalCells = tfoot.find('.total-cell');
        const tbody = table.find('tbody');
        const rows = tbody.find('tr.payroll-row:visible');
        
        // Initialize totals array
        const totals = new Array(totalCells.length).fill(0);
        
        // Sum all visible rows
        rows.each(function() {
            const cells = $(this).find('td');
            let totalIdx = 0;
            
            cells.each(function() {
                const cell = $(this);
                // Check if it's a numerical cell (monthly salary, basic pay, allowances, deductions, or net)
                if (cell.hasClass('ec-num') || cell.hasClass('cell-net')) {
                    const val = rawNum(cell.text());
                    if (totalIdx < totals.length) {
                        totals[totalIdx] += val;
                        totalIdx++;
                    }
                }
            });
        });
        
        // Update total cells
        totalCells.each(function(idx) {
            if (idx < totals.length) {
                $(this).text(fmt(totals[idx]));
            }
        });
    }
    
    // Recalculate totals on filter change
    function recalculateAllTotals() {
        calculateFooterTotals('payrollTable1');
        calculateFooterTotals('payrollTable2');
    }

    // ── Inline Editing ─────────────────────────────────────────────────────
    $(document).on('click', '.editable-cell', function (e) {
        if ($(this).hasClass('editing') || $(this).closest('.modal').length) return;

        const cell    = $(this);
        const isNum   = cell.hasClass('ec-num');
        const origText = cell.text().trim();
        const rawVal  = isNum ? rawNum(origText) : origText;

        cell.addClass('editing').empty();

        const input = $('<input class="cell-input">')
            .attr('type', isNum ? 'number' : 'text')
            .attr('step', isNum ? '0.01' : undefined)
            .val(isNum && rawVal !== 0 ? parseFloat(rawVal).toFixed(2) : (isNum ? '' : rawVal));

        cell.append(input);
        input.focus();
        if (isNum) input.select();

        input.on('blur', function () {
            const newVal  = $(this).val().trim();
            const changed = (newVal !== (isNum && rawVal !== 0 ? parseFloat(rawVal).toFixed(2) : String(rawVal)));

            if (isNum) {
                cell.text(newVal === '' ? '0.00' : fmt(newVal));
            } else {
                cell.text(newVal);
            }
            cell.removeClass('editing');

            if (!changed) return;

            cell.addClass('saving');
            $.ajax({
                url: '/api/update-cell', type: 'POST',
                data: { type: cell.data('type'), field: cell.data('field'), id: cell.data('id'), value: newVal },
                dataType: 'json',
                success: function (r) {
                    cell.removeClass('saving');
                    if (r.success) {
                        cell.addClass('saved');
                        setTimeout(function () { cell.removeClass('saved'); }, 900);
                        
                        // Update the amount received (net) for the row WITHOUT page refresh
                        const tr = cell.closest('tr');
                        const type = cell.data('type');
                        if (type === 'payroll' || type === 'employee') {
                            let gross = 0;
                            let deds = 0;
                            
                            // Logic depends on which sheet we are in
                            const tableId = cell.closest('table').attr('id');
                            if (tableId === 'payrollTable1') {
                                const basic = rawNum(tr.find('[data-field="basic_pay"]').text());
                                const pera = rawNum(tr.find('[data-field="pera"]').text());
                                const rata = rawNum(tr.find('[data-field="rata"]').text());
                                gross = basic + pera + rata;
                                
                                const tax = rawNum(tr.find('[data-field="tax"]').text());
                                const ph = rawNum(tr.find('[data-field="philhealth"]').text());
                                const lr = rawNum(tr.find('[data-field="gsis"]').text());
                                const pi = rawNum(tr.find('[data-field="pagibig"]').text());
                                const ml = rawNum(tr.find('[data-field="mpl_lite"]').text());
                                const emg = rawNum(tr.find('[data-field="emergency_loan"]').text());
                                const mg = rawNum(tr.find('[data-field="mpl_gsis"]').text());
                                const comp = rawNum(tr.find('[data-field="computer_loan"]').text());
                                const rb = rawNum(tr.find('[data-field="rural_bank_loan"]').text());
                                const fcb = rawNum(tr.find('[data-field="fcb_loan"]').text());
                                deds = tax + ph + lr + pi + ml + emg + mg + comp + rb + fcb;
                            } else if (tableId === 'payrollTable2') {
                                const basic = rawNum(tr.find('[data-field="basic_pay"]').text());
                                const cloth = rawNum(tr.find('[data-field="clothing_allowance"]').text());
                                gross = basic + cloth;
                                
                                const gfal = rawNum(tr.find('[data-field="gfal"]').text());
                                const sss = rawNum(tr.find('[data-field="sss_premium"]').text());
                                const mll = rawNum(tr.find('[data-field="mpl_lite_loan"]').text());
                                const mg = rawNum(tr.find('[data-field="mpl_gsis"]').text());
                                const fcb = rawNum(tr.find('[data-field="fcb_loan"]').text());
                                const pol = rawNum(tr.find('[data-field="policy_loan"]').text());
                                const comp = rawNum(tr.find('[data-field="computer_loan"]').text());
                                const rb = rawNum(tr.find('[data-field="rural_bank_loan"]').text());
                                const emg = rawNum(tr.find('[data-field="emergency_loan"]').text());
                                deds = gfal + sss + mll + mg + fcb + pol + comp + rb + emg;
                            }
                            
                            tr.find('.cell-net').text(fmt(gross - deds));
                        }
                        
                        // Recalculate totals for the current visible table
                        recalculateAllTotals();
                        
                        // Update fundsAmount in signatories based on visible rows
                        let totalVisibleNet = 0;
                        $('.payroll-row:visible').each(function() {
                            totalVisibleNet += rawNum($(this).find('.cell-net').text());
                        });
                        $('#fundsAmount').text(fmt(totalVisibleNet));
                    } else {
                        alert('Save failed: ' + (r.message || 'unknown error'));
                        cell.text(origText);
                    }
                },
                error: function () {
                    cell.removeClass('saving');
                    alert('Network error — cell could not be saved.');
                    cell.text(origText);
                }
            });
        });

        input.on('keydown', function (e) {
            if (e.key === 'Enter')  { $(this).blur(); }
            if (e.key === 'Escape') {
                cell.removeClass('editing').text(origText);
            }
        });
    });

    // ── Search & Filter ────────────────────────────────────────────────────
    function filterTable() {
        const term = $('#searchInput').val().toLowerCase().trim();
        const dept = $('#filterDepartment').val();
        const month = $('#filterMonth').val();
        let visibleNet = 0;
        
        $('.payroll-row').each(function () {
            const nameMatch = !term || $(this).data('name').includes(term) || $(this).data('position').includes(term);
            const deptMatch = !dept || $(this).data('department') === dept;
            const monthMatch = !month || String($(this).data('month')) === month;
            const visible = nameMatch && deptMatch && monthMatch;
            $(this).toggle(visible);
            
            if (visible) {
                const netVal = rawNum($(this).find('.cell-net').text());
                visibleNet += netVal;
            }
        });
        
        // Update signatories amount based on filter
        $('#fundsAmount').text(fmt(visibleNet));
        
        // Recalculate footer totals
        recalculateAllTotals();
    }

    $('#searchBtn').click(filterTable);
    $('#filterDepartment').change(filterTable);
    $('#filterMonth').change(filterTable);
    $('#searchInput').keypress(function (e) { if (e.which === 13) filterTable(); });

    // ── Modal Handlers ─────────────────────────────────────────────────────
    $('#addRecordBtn').click(function () {
        $('#modalTitle').text('Add Payroll Record');
        $('#payroll_id').val('');
        $('#payrollForm')[0].reset();
        
        // Auto-fill dates with current 15-day period logic if possible, or leave blank
        const now = new Date();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const y = now.getFullYear();
        $('#period_start').val(`${y}-${m}-01`);
        $('#period_end').val(`${y}-${m}-15`);

        $('#addRecordForm').show();
    });

    $('#cancelBtn').click(function () {
        $('#addRecordForm').hide();
    });

    $('#employee_select').change(function () {
        const salary = $(this).find(':selected').data('salary');
        if (salary) {
            $('#monthly_salary').val(parseFloat(salary).toFixed(2));
            $('#amount_earned').val((parseFloat(salary) / 2).toFixed(2));
        } else {
            $('#monthly_salary').val('');
            $('#amount_earned').val('');
        }
    });

    $('#payrollForm').submit(function (e) {
        e.preventDefault();
        $.ajax({
            url: '/api/save-payroll', type: 'POST',
            data: $(this).serialize(), dataType: 'json',
            success: function (r) {
                if (r.success) { alert('Record saved!'); location.reload(); }
                else alert('Error: ' + r.message);
            },
            error: function () { alert('Error saving record.'); }
        });
    });

    // Import modal logic
    $('#openImportBtn').click(function () {
        $('#importModal').show();
    });
    $('#cancelImportBtn').click(function () {
        $('#importModal').hide();
    });
    $('#importFileInput').change(function() {
        if (this.files.length > 0) {
            $('#doImportBtn').prop('disabled', false);
            $('#importDropZone span').text(this.files[0].name);
        }
    });
    $('#doImportBtn').click(function() {
        const file = $('#importFileInput')[0].files[0];
        if (!file) return;
        const fd = new FormData();
        fd.append('backup_file', file);
        $(this).prop('disabled', true).text('Importing...');
        $.ajax({
            url: '/api/import-data', type: 'POST', data: fd,
            processData: false, contentType: false, dataType: 'json',
            success: function(r) {
                if (r.success) { alert('Import successful!'); location.reload(); }
                else { alert('Import failed: ' + r.message); $('#doImportBtn').prop('disabled', false).text('Import Data'); }
            },
            error: function() { alert('Network error during import.'); $('#doImportBtn').prop('disabled', false).text('Import Data'); }
        });
    });

    // Initialize footer totals on page load
    recalculateAllTotals();

});

// ── Global helpers ─────────────────────────────────────────────────────────
function exportExcel() {
    const period = $('#filterMonth').val();
    let url = '/api/export-excel';
    if (period) {
        url += '?period=' + encodeURIComponent(period);
    }
    window.location.href = url;
}

function deleteRecord(id) {
    if (!confirm('Delete this payroll record?')) return;
    $.post('/api/delete-payroll', { id: id }, function (r) {
        if (r.success) location.reload();
        else alert('Error: ' + r.message);
    }, 'json');
}

function disburseRecord(id) {
    const officer = prompt('Enter the name of the Disbursing Officer:').trim();
    if (!officer) return;

    if (!confirm(`Mark this record as disbursed by ${officer}? THIS ACTIONS LOCKS THE RECORD FROM EDITS.`)) return;

    $.post('/api/disburse-payroll', { id: id, disbursing_officer: officer }, function (r) {
        if (r.success) {
            alert('Record strictly disbursed & locked!');
            location.reload();
        } else {
            alert('Error: ' + r.message);
        }
    }, 'json');
}

function editRecord(id) {
    $.ajax({
        url: '/api/get-payroll', type: 'GET', data: { id: id }, dataType: 'json',
        success: function (r) {
            if (!r.success) { alert('Error: ' + r.message); return; }
            const d = r.data;
            $('#modalTitle').text('Edit Payroll Record');
            $('#payroll_id').val(d.id);
            $('#employee_select').val(d.employee_id);
            $('#period_start').val(d.period_start || '');
            $('#period_end').val(d.period_end || '');
            $('#monthly_salary').val(parseFloat(d.monthly_salary).toFixed(2));
            $('#amount_earned').val(parseFloat(d.basic_pay).toFixed(2));
            $('#pera').val(parseFloat(d.pera).toFixed(2));
            $('#rata').val(parseFloat(d.rata).toFixed(2));
            $('#tax').val(parseFloat(d.tax).toFixed(2));
            $('#gsis').val(parseFloat(d.gsis).toFixed(2));
            $('#philhealth').val(parseFloat(d.philhealth).toFixed(2));
            $('#pagibig').val(parseFloat(d.pagibig).toFixed(2));
            $('#mpl_lite').val(parseFloat(d.mpl_lite).toFixed(2));
            $('#emergency_loan').val(parseFloat(d.emergency_loan).toFixed(2));
            $('#computer_loan').val(parseFloat(d.computer_loan).toFixed(2));
            $('#rural_bank_loan').val(parseFloat(d.rural_bank_loan).toFixed(2));
            $('#fcb_loan').val(parseFloat(d.fcb_loan).toFixed(2));
            $('#mpl_gsis').val(parseFloat(d.mpl_gsis).toFixed(2));
            $('#addRecordForm').show();
        },
        error: function () { alert('Error fetching record.'); }
    });
}

function escHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
