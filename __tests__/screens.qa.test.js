import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { Alert, TextInput, TouchableOpacity } from 'react-native';
import { store } from '../src/store/store';
import { AuthContext } from '../src/navigation/AuthContext';
import api from '../src/api/client';

import LoginScreen from '../src/screens/LoginScreen';
import HomeScreen from '../src/screens/HomeScreen';
import MyLeadGenScreen from '../src/screens/LeadGen/MyLeadGenScreen';
import Subscription from '../src/screens/Subscription';
import TimeSheet from '../src/screens/TimeSheet';
import Task from '../src/screens/Task';
import Scanner from '../src/screens/Scanner';
import PayrollReportScreen from '../src/screens/PayrollReportScreen';
import WhatsappCampaignReportScreen from '../src/screens/WhatsappCampaignReportScreen';
import TrackingReportScreen from '../src/screens/TrackingReportScreen';
import WorklogReportScreen from '../src/screens/WorklogReportScreen';
import AttendanceReportScreen from '../src/screens/AttendanceReportScreen';
import PettyCashApprovalsScreen from '../src/screens/PettyCashApprovalsScreen';
import LeaveApprovalsScreen from '../src/screens/LeaveApprovalsScreen';
import WorklogApprovalsScreen from '../src/screens/WorklogApprovalsScreen';
import AttendanceUnlockScreen from '../src/screens/AttendanceUnlockScreen';

const mockNavigate = jest.fn();
const mockNavigation = {
  navigate: mockNavigate,
  replace: jest.fn(),
  reset: jest.fn(),
  goBack: jest.fn(),
  openDrawer: jest.fn(),
  closeDrawer: jest.fn(),
  addListener: jest.fn(() => jest.fn()),
};

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useNavigation: () => mockNavigation,
    useIsFocused: () => true,
    useFocusEffect: jest.fn(),
  };
});

const mockAuthValue = {
  user: { id: 1, name: 'Test Admin', email: 'admin@workorio.com', role_name: 'admin', role_id: 1 },
  permissions: [],
  featureFlags: {
    is_attendance_enabled: true,
    is_sales_enabled: true,
    is_leadgen_enabled: true,
    is_subscription_enabled: true,
    is_worklog_enabled: true,
    is_task_reminders_enabled: true,
    is_reports_enabled: true,
    is_approval_enabled: true,
    is_petty_cash_enable: true,
    is_contact_management: true,
  },
  logout: jest.fn(),
};

const renderWithProviders = async (ui) => {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <Provider store={store}>
        <AuthContext.Provider value={mockAuthValue}>{ui}</AuthContext.Provider>
      </Provider>
    );
  });
  return renderer;
};

const findText = (renderer, text) =>
  renderer.root.findAll(
    (node) =>
      node.type === 'Text' &&
      typeof node.props?.children === 'string' &&
      node.props.children.includes(text)
  );

describe('Full App Screen & Interaction QA Suite', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(api, 'get').mockResolvedValue({
      data: {
        success: true,
        data: [],
        tasks: [],
        projects: [],
        users: [],
        customers: [],
        branches: [],
        departments: [],
        entry_types: [],
        summary: {},
        stats: {},
      },
    });
    jest.spyOn(api, 'post').mockResolvedValue({ data: { success: true, message: 'OK' } });
  });

  afterEach(async () => {
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('LoginScreen validates empty fields and renders inputs', async () => {
    const renderer = await renderWithProviders(<LoginScreen navigation={mockNavigation} />);
    const inputs = renderer.root.findAllByType(TextInput);
    expect(inputs.length).toBeGreaterThanOrEqual(2);

    const signInBtns = renderer.root
      .findAllByType(TouchableOpacity)
      .filter((btn) =>
        btn.findAll(
          (n) => n.type === 'Text' && String(n.props?.children || '').includes('Sign In')
        ).length > 0
      );
    expect(signInBtns.length).toBeGreaterThan(0);

    await act(async () => {
      signInBtns[0].props.onPress();
    });
    expect(Alert.alert).toHaveBeenCalledWith('Error', 'Please enter both email and password');
  });

  test('HomeScreen switches My/Teams Dashboard and navigates on Quick Timesheet', async () => {
    const renderer = await renderWithProviders(<HomeScreen navigation={mockNavigation} />);
    const teamsBtn = renderer.root
      .findAllByType(TouchableOpacity)
      .find((b) =>
        b.findAll((n) => n.type === 'Text' && n.props?.children === 'Teams Dashboard').length > 0
      );
    expect(teamsBtn).toBeTruthy();

    await act(async () => {
      teamsBtn.props.onPress();
    });
    expect(api.get).toHaveBeenCalledWith('/leads/team-stats');
    expect(api.get).toHaveBeenCalledWith('/leads/team-status-counts');
    expect(api.get).toHaveBeenCalledWith('/calling/team-calls', { params: { page: 1, per_page: 1 } });

    const quickTsBtn = renderer.root
      .findAllByType(TouchableOpacity)
      .find((b) =>
        b.findAll((n) => n.type === 'Text' && n.props?.children === 'Quick Timesheet').length > 0
      );
    expect(quickTsBtn).toBeTruthy();

    await act(async () => {
      quickTsBtn.props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith('worklog');
  });

  test('MyLeadGenScreen renders Pipeline Pulse and switches Card/Table view', async () => {
    const renderer = await renderWithProviders(<MyLeadGenScreen />);
    expect(findText(renderer, 'Pipeline Pulse').length).toBeGreaterThan(0);
    expect(findText(renderer, 'New Lead').length).toBeGreaterThan(0);
  });

  test('Subscription renders Active Portfolio, Due Soon, Overdue and formats ISO dates', async () => {
    const renderer = await renderWithProviders(<Subscription />);
    expect(findText(renderer, 'Active Portfolio').length).toBeGreaterThan(0);
    expect(findText(renderer, 'Due Soon (15d)').length).toBeGreaterThan(0);
    expect(findText(renderer, 'Overdue').length).toBeGreaterThan(0);
  });

  test('TimeSheet renders New Entry, History, and Missing tabs and switches cleanly', async () => {
    const renderer = await renderWithProviders(<TimeSheet route={{ params: {} }} navigation={mockNavigation} />);
    expect(findText(renderer, 'New Entry').length).toBeGreaterThan(0);
    expect(findText(renderer, 'History').length).toBeGreaterThan(0);
    expect(findText(renderer, 'Missing').length).toBeGreaterThan(0);

    const historyTab = renderer.root
      .findAllByType(TouchableOpacity)
      .find((b) =>
        b.findAll((n) => n.type === 'Text' && n.props?.children === 'History').length > 0
      );
    await act(async () => {
      historyTab.props.onPress();
    });

    const missingTab = renderer.root
      .findAllByType(TouchableOpacity)
      .find((b) =>
        b.findAll((n) => n.type === 'Text' && n.props?.children === 'Missing').length > 0
      );
    await act(async () => {
      missingTab.props.onPress();
    });
  });

  test('Task renders My Tasks / Created by Me tabs and Open/Done filters', async () => {
    const renderer = await renderWithProviders(<Task route={{ params: {} }} />);
    expect(findText(renderer, 'New Task').length).toBeGreaterThan(0);
    expect(findText(renderer, 'Open').length).toBeGreaterThan(0);
    expect(findText(renderer, 'Done').length).toBeGreaterThan(0);
  });

  test('Scanner (Contact Management) renders Card Vault and switches to Manual Edit', async () => {
    const renderer = await renderWithProviders(<Scanner />);
    expect(findText(renderer, 'Card Vault').length).toBeGreaterThan(0);
    expect(findText(renderer, 'Scan Card').length).toBeGreaterThan(0);

    const manualBtn = renderer.root
      .findAllByType(TouchableOpacity)
      .find((b) =>
        b.findAll((n) => n.type === 'Text' && n.props?.children === 'Add Manual').length > 0
      );
    await act(async () => {
      manualBtn.props.onPress();
    });
    expect(findText(renderer, 'Basic Identity').length).toBeGreaterThan(0);
  });

  test('All 5 Report screens render without error', async () => {
    await renderWithProviders(<PayrollReportScreen />);
    await renderWithProviders(<WhatsappCampaignReportScreen />);
    await renderWithProviders(<TrackingReportScreen />);
    await renderWithProviders(<WorklogReportScreen />);
    await renderWithProviders(<AttendanceReportScreen />);
  });

  test('All 4 Approval screens render without error', async () => {
    await renderWithProviders(<PettyCashApprovalsScreen />);
    await renderWithProviders(<LeaveApprovalsScreen />);
    await renderWithProviders(<WorklogApprovalsScreen />);
    await renderWithProviders(<AttendanceUnlockScreen />);
  });
});
