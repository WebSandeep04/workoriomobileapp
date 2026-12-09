/* ==========================================================================
   Workorio Mobile App Design Runtime (Drawer, Table-to-Card, Attendance Pill)
   ========================================================================== */
(function () {
  var root = window.__APP_ROOT__ || './';

  var MENU_HUBS = [
    {
      id: 'general',
      title: 'General',
      open: true,
      items: [
        { title: 'Dashboard', icon: 'bi-grid-1x2', href: 'dashboard.html' },
        { title: 'All App Pages', icon: 'bi-collection', href: 'index.html' },
      ],
    },
    {
      id: 'sales',
      title: 'SalesHub',
      items: [
        {
          title: 'LMS',
          icon: 'bi-person-lines-fill',
          subs: [
            ['All Data', 'alldata.html'],
            ['My Leads', 'myleads.html'],
            ['Team Leads', 'teamleads.html'],
            ['Assigned Leads', 'assignedleads.html'],
            ['Follow Up', 'followup.html'],
            ['Quotation', 'quotation/index.html'],
            ['Payment Followup', 'payment-followup.html'],
            ['Lead Form', 'formbuilder/index.html'],
            ['External Leads', 'indiamart/index.html'],
            ['External Junk Leads', 'indiamart/junk.html'],
          ],
        },
        {
          title: 'Lead Generation',
          icon: 'bi-person-plus',
          subs: [['My Gen Leads', 'leadgen/my.html']],
        },
        {
          title: 'Tele Calling',
          icon: 'bi-telephone',
          subs: [
            ['All Calls', 'calling/all.html'],
            ['List', 'calling/list/index.html'],
            ['Campaign', 'calling/index.html'],
            ['Lock Calling', 'calling/lock.html'],
            ['My Calls', 'calling/mycalling.html'],
            ['Team Calls', 'calling/team.html'],
            ['Assigned Calls', 'calling/assigned.html'],
            ['Converted Calls', 'calling/converted.html'],
            ["Today's Calls", 'calling/todayscalling.html'],
            ['Junk Calls', 'calling/junk.html'],
          ],
        },
        {
          title: 'Subscriptions & Renewals',
          icon: 'bi-arrow-repeat',
          subs: [['Subs & Renewal', 'subscription/index.html']],
        },
        {
          title: 'Contact Management',
          icon: 'bi-person-rolodex',
          subs: [['Contact Management', 'contact-management/index.html']],
        },
        {
          title: 'Social Media',
          icon: 'bi-share',
          subs: [
            ['Calendar', 'calendar/index.html'],
            ['Manage Calendar', 'calendar/client-event-links/clients.html'],
          ],
        },
        {
          title: 'Email Marketing',
          icon: 'bi-envelope',
          subs: [['Email Marketing', 'email-marketing/index.html']],
        },
      ],
    },
    {
      id: 'workforce',
      title: 'Workforce',
      items: [
        {
          title: 'Employees',
          icon: 'bi-people',
          subs: [
            ['Employees', 'employees/index.html'],
            ['Manage Shifts', 'employees/shifts.html'],
          ],
        },
        {
          title: 'Projects',
          icon: 'bi-kanban',
          subs: [['Projects', 'customer-project/index.html']],
        },
        {
          title: 'Tracking',
          icon: 'bi-geo-alt',
          subs: [['Tracking', 'tracking/index.html']],
        },
        {
          title: 'Tasks & Reminders',
          icon: 'bi-check2-square',
          subs: [
            ['All Tasks', 'worklog/all-tasks.html'],
            ['Task', 'worklog/task.html'],
            ['Signal Task', 'worklog/signal-task.html'],
            ['My Tasks', 'worklog/my-tasks.html'],
          ],
        },
        {
          title: 'Workflow',
          icon: 'bi-diagram-3',
          subs: [
            ['Critical Path', 'critical-path/index.html'],
            ['Workflow Templates', 'workflow/templates/index.html'],
            ['Dependencies', 'workflow/dependencies/index.html'],
          ],
        },
        {
          title: 'Timesheet',
          icon: 'bi-clock-history',
          subs: [
            ['Timesheet', 'worklog/index.html'],
            ['Timesheet History', 'worklog/history.html'],
            ['Missing Entries Summary', 'worklog/missing-summary.html'],
          ],
        },
        {
          title: 'Attendance',
          icon: 'bi-calendar-check',
          subs: [
            ['Mark Attendance', 'attendance/index.html'],
            ['Attendance History', 'attendance/history.html'],
            ['Leave', 'leave/index.html'],
          ],
        },
        {
          title: 'Payroll',
          icon: 'bi-cash-stack',
          subs: [
            ['Attendance Review', 'payroll/attendance_review.html'],
            ['Process Payroll', 'payroll/process.html'],
            ['Exemptions', 'payroll/exemptions.html'],
          ],
        },
        {
          title: 'Loan Management',
          icon: 'bi-bank',
          subs: [
            ['My Financial Requests', 'loans/index.html'],
            ['Manage Financial Requests', 'loans/manage_index.html'],
          ],
        },
        {
          title: 'Reports',
          icon: 'bi-bar-chart',
          subs: [
            ['Attendance Report', 'attendance/report.html'],
            ['Salary Report', 'payroll/report.html'],
            ['Timesheet Report', 'worklog/report.html'],
            ['Tracking Report', 'tracking/report.html'],
          ],
        },
        {
          title: 'Documents',
          icon: 'bi-file-earmark-text',
          subs: [
            ['Manage Documents', 'document/index.html'],
            ['My Documents', 'document/show.html'],
          ],
        },
        {
          title: 'Petty Cash',
          icon: 'bi-wallet2',
          subs: [['Petty Cash', 'pettycash/index.html']],
        },
        {
          title: 'Approvals',
          icon: 'bi-shield-check',
          subs: [
            ['Petty Approval', 'pettycash/approvals.html'],
            ['Timesheet Approvals', 'worklog/approvals.html'],
            ['Attendance Approval', 'attendance/approval.html'],
            ['Unlock Attendance', 'attendance/unlock.html'],
            ['Leave Approval', 'leave/approvals.html'],
            ['Financial Request Approval', 'loans/admin_index.html'],
            ['Employee Approval', 'employees/approvals.html'],
            ['Payroll Approval', 'payroll/approvals.html'],
          ],
        },
        {
          title: 'Asset Management',
          icon: 'bi-laptop',
          subs: [['Asset Management', 'admin/asset-management/index.html']],
        },
      ],
    },
    {
      id: 'whatsapp',
      title: 'WhatsApp Management',
      items: [
        { title: 'WhatsApp Campaign', icon: 'bi-megaphone', href: 'whatsapp_campaigns/index.html' },
        { title: 'WhatsApp Inbox', icon: 'bi-inbox', href: 'whatsapp_inbox/index.html' },
        { title: 'Templates', icon: 'bi-file-code', href: 'whatsapp_templates/index.html' },
      ],
    },
    {
      id: 'setup',
      title: 'Software Setup',
      items: [
        {
          title: 'Organization Setup',
          icon: 'bi-building',
          subs: [
            ['Branches', 'master/branches.html'],
            ['Business Type', 'business.html'],
            ['Countries', 'countries.html'],
            ['State', 'state.html'],
            ['City', 'city.html'],
            ['Places', 'places/index.html'],
            ['Map API Setting', 'software-setup/map-settings/index.html'],
            ['AI API Settings', 'software-setup/ai-settings/index.html'],
          ],
        },
        {
          title: 'User & Access',
          icon: 'bi-key',
          subs: [
            ['User Management', 'user.html'],
            ['Role Master', 'role-master/index.html'],
          ],
        },
        {
          title: 'Employee Setup',
          icon: 'bi-person-gear',
          subs: [
            ['Departments', 'master/departments.html'],
            ['Designations', 'master/designations.html'],
            ['Employment Types', 'master/employment-types.html'],
            ['Entry Types', 'entry-type/index.html'],
          ],
        },
        {
          title: 'Attendance Setup',
          icon: 'bi-calendar2-week',
          subs: [
            ['Shifts', 'master/shifts.html'],
            ['Holidays', 'holiday/index.html'],
            ['Late Reasons', 'master/late_reasons.html'],
            ['Missed Reason', 'calendar/missed-reasons.html'],
            ['Leave Types', 'software-setup/leave-type/index.html'],
          ],
        },
        {
          title: 'Sales Setup',
          icon: 'bi-sliders',
          subs: [
            ['Calling Types', 'calling/callingtype.html'],
            ['Customer', 'customer/index.html'],
            ['Lead Source', 'source.html'],
            ['Product', 'product.html'],
            ['Sales Status', 'status.html'],
            ['Quotation Setup', 'quotation/setup.html'],
            ['IndiaMART Setup', 'software-setup/indiamart-settings/index.html'],
          ],
        },
        {
          title: 'Project Setup',
          icon: 'bi-folder',
          subs: [
            ['Open Project', 'project/index.html'],
            ['Project Services', 'customer-analytics/index.html'],
          ],
        },
        {
          title: 'Task & Workflow Setup',
          icon: 'bi-list-check',
          subs: [
            ['Checklist', 'checklist/index.html'],
            ['Status-Checklist', 'calendar/status-checklist.html'],
            ['Task Status', 'task-status/index.html'],
            ['Common Events', 'calendar/common-events.html'],
            ['Module', 'module/index.html'],
            ['AI Scheduler Setup', 'setup/ai_scheduler.html'],
          ],
        },
        {
          title: 'Calendar Setup',
          icon: 'bi-calendar-event',
          subs: [
            ['Calendar Clients', 'calendar/clients.html'],
            ['Calendar Events', 'calendar/events.html'],
            ['Calendar Social Handles', 'calendar/social.html'],
            ['Calendar Status', 'calendar/status.html'],
          ],
        },
        {
          title: 'Payroll Setup',
          icon: 'bi-receipt',
          subs: [
            ['Payroll Settings', 'payroll/settings.html'],
            ['Salary Components', 'payroll/components.html'],
            ['Salary Structures', 'payroll/structures.html'],
            ['Statutory Rules', 'payroll/statutory.html'],
          ],
        },
        {
          title: 'Asset Setup',
          icon: 'bi-hdd',
          subs: [
            ['Asset Categories', 'software-setup/asset-category/index.html'],
            ['Asset Status', 'software-setup/asset-status/index.html'],
            ['Asset Types', 'software-setup/asset-type/index.html'],
            ['Open Assets', 'software-setup/assets/index.html'],
          ],
        },
        {
          title: 'Finance Setup',
          icon: 'bi-coin',
          subs: [
            ['Expenses', 'expenses.html'],
            ['Opening Balance', 'opening-balance.html'],
            ['Suppliers', 'software-setup/supplier/index.html'],
          ],
        },
        {
          title: 'Communication Setup',
          icon: 'bi-bell',
          subs: [
            ['Client Social Handles', 'calendar/client-social.html'],
            ['Whatsapp Template', 'setup/whatsapp-template.html'],
            ['WhatsApp MSG91 Settings', 'software-setup/msg91-settings/index.html'],
            ['Notifications', 'software-setup/notifications/index.html'],
            ['Email Alerts', 'software-setup/email-alerts/index.html'],
          ],
        },
        {
          title: 'Subscription Setup',
          icon: 'bi-credit-card',
          subs: [['Subscription Status', 'subscription-status.html']],
        },
        {
          title: 'Log',
          icon: 'bi-journal-text',
          subs: [
            ['Email Delivery Log', 'software-setup/email-alerts/logs.html'],
            ['Posting Log', 'setup/posting_log/index.html'],
            ['AI Task Log', 'worklog/ai-task-logs.html'],
          ],
        },
      ],
    },
  ];

  function buildDrawer() {
    if (document.getElementById('appDrawer')) return;

    var backdrop = document.createElement('div');
    backdrop.id = 'appDrawerBackdrop';
    backdrop.className = 'app-drawer-backdrop';

    var drawer = document.createElement('aside');
    drawer.id = 'appDrawer';
    drawer.className = 'app-drawer';

    drawer.innerHTML =
      '<div class="app-drawer-head">' +
        '<div class="app-topbar-left">' +
          '<div class="app-brand-box"><img src="' + root + 'img/w.png" alt="W"></div>' +
          '<div><div class="app-brand-title">Workorio</div><div class="app-brand-sub">CRM &amp; Workspace</div></div>' +
        '</div>' +
        '<button type="button" class="app-drawer-close" id="appDrawerClose"><i class="bi bi-x-lg"></i></button>' +
      '</div>' +
      '<div class="app-drawer-search">' +
        '<input type="text" id="appDrawerSearchInput" placeholder="Search menu or module...">' +
      '</div>' +
      '<div class="app-drawer-body" id="appDrawerBody"></div>' +
      '<div class="app-drawer-footer">' +
        '<div class="app-profile-card">' +
          '<img src="' + root + 'img/avatar.png" alt="Profile">' +
          '<div><div class="app-profile-name">Alex Morgan</div><div class="app-profile-email">alex@workorio.com</div></div>' +
          '<a href="' + root + 'auth/login.html" class="app-signout-btn" title="Sign Out"><i class="bi bi-box-arrow-right"></i></a>' +
        '</div>' +
      '</div>';

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    var currentPath = window.location.pathname.replace(/\\/g, '/');

    function renderMenu(filter) {
      var body = document.getElementById('appDrawerBody');
      var q = (filter || '').trim().toLowerCase();
      var html = '';

      MENU_HUBS.forEach(function (hub) {
        var hubItemsHtml = '';
        hub.items.forEach(function (item) {
          if (item.subs) {
            var matchedSubs = item.subs.filter(function (s) {
              return !q || s[0].toLowerCase().indexOf(q) !== -1 || item.title.toLowerCase().indexOf(q) !== -1;
            });
            if (q && matchedSubs.length === 0) return;

            var subsHtml = matchedSubs
              .map(function (s) {
                var isAct = currentPath.endsWith('/' + s[1]);
                return (
                  '<a href="' + root + s[1] + '" class="app-sub-link' + (isAct ? ' active' : '') + '">' +
                    '<span class="app-sub-dot"></span><span>' + s[0] + '</span>' +
                  '</a>'
                );
              })
              .join('');

            var subOpen = q ? 'block' : 'none';
            hubItemsHtml +=
              '<div>' +
                '<button type="button" class="app-menu-btn" data-toggle-sub="1">' +
                  '<span><i class="bi ' + item.icon + ' me-2"></i>' + item.title + '</span>' +
                  '<i class="bi bi-chevron-right" style="font-size:11px;"></i>' +
                '</button>' +
                '<div class="app-sub-list" style="display:' + subOpen + ';">' + subsHtml + '</div>' +
              '</div>';
          } else {
            if (q && item.title.toLowerCase().indexOf(q) === -1) return;
            var isActItem = currentPath.endsWith('/' + item.href);
            hubItemsHtml +=
              '<a href="' + root + item.href + '" class="app-menu-btn' + (isActItem ? ' active' : '') + '">' +
                '<span><i class="bi ' + item.icon + ' me-2"></i>' + item.title + '</span>' +
              '</a>';
          }
        });

        if (!hubItemsHtml) return;
        var hubOpen = q || hub.open ? 'block' : 'none';
        html +=
          '<div style="margin-bottom:8px;">' +
            '<div class="app-hub-title" data-toggle-hub="1">' +
              '<span>' + hub.title + '</span>' +
              '<i class="bi bi-chevron-down" style="font-size:11px;"></i>' +
            '</div>' +
            '<div class="app-hub-items" style="display:' + hubOpen + ';">' + hubItemsHtml + '</div>' +
          '</div>';
      });

      body.innerHTML = html || '<div style="text-align:center;padding:24px;color:#71717A;font-size:13px;">No matching pages</div>';

      body.querySelectorAll('[data-toggle-hub]').forEach(function (el) {
        el.addEventListener('click', function () {
          var next = el.nextElementSibling;
          next.style.display = next.style.display === 'none' ? 'block' : 'none';
        });
      });

      body.querySelectorAll('[data-toggle-sub]').forEach(function (el) {
        el.addEventListener('click', function () {
          var next = el.nextElementSibling;
          next.style.display = next.style.display === 'none' ? 'flex' : 'none';
        });
      });
    }

    renderMenu('');

    function openDrawer() {
      drawer.classList.add('open');
      backdrop.classList.add('open');
    }
    function closeDrawer() {
      drawer.classList.remove('open');
      backdrop.classList.remove('open');
    }

    var openBtn = document.getElementById('appHamburgerBtn');
    if (openBtn) openBtn.addEventListener('click', openDrawer);
    document.getElementById('appDrawerClose').addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', closeDrawer);
    document.getElementById('appDrawerSearchInput').addEventListener('input', function (e) {
      renderMenu(e.target.value);
    });
  }

  function enhanceTables() {
    document.querySelectorAll('.app-content table').forEach(function (tbl) {
      var headers = [];
      tbl.querySelectorAll('thead th').forEach(function (th) {
        headers.push(th.textContent.trim());
      });
      if (headers.length === 0) return;

      tbl.classList.add('app-mobile-table');
      tbl.querySelectorAll('tbody tr').forEach(function (tr) {
        tr.querySelectorAll('td').forEach(function (td, i) {
          if (!td.getAttribute('data-label') && headers[i]) {
            td.setAttribute('data-label', headers[i]);
          }
        });
      });
    });
  }

  function initAttendancePill() {
    var pill = document.getElementById('appAttPill');
    if (!pill) return;
    pill.addEventListener('click', function () {
      pill.classList.toggle('is-out');
      var txt = pill.querySelector('.app-att-text');
      if (txt) {
        txt.textContent = pill.classList.contains('is-out') ? 'Punched Out' : 'In 09:32 AM';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    buildDrawer();
    enhanceTables();
    initAttendancePill();
  });
})();
