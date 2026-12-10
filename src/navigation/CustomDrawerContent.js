import React, { useContext, useState } from 'react';
import { View, Text, TouchableOpacity, Image, TextInput } from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { AuthContext } from './AuthContext';
import { mobileMenuConfig } from './menuConfig';
import WorkorioMark from '../../workorio-design/img/w.png';

const BOOTSTRAP_ICON_MAP = {
  // Standalone Items
  'bi bi-shop': 'storefront-outline',
  'bi bi-kanban': 'apps-outline',
  'bi bi-arrow-repeat': 'repeat-outline',
  'bi bi-geo-alt': 'location-outline',
  'bi bi-cash-stack': 'cash-outline',
  'bi bi-cash': 'cash-outline',
  'bi bi-person-lines-fill': 'people-outline',
  'bi bi-box-seam': 'cube-outline',
  'bi bi-envelope': 'mail-outline',
  'bi bi-person': 'person-outline',
  'bi bi-collection': 'layers-outline',
  'bi bi-megaphone': 'megaphone-outline',
  'bi bi-lock': 'lock-closed-outline',
  'bi bi-calendar-date': 'calendar-clear-outline',
  'bi bi-calendar-minus': 'calendar-outline',
  'bi bi-trash': 'trash-outline',
  'bi bi-people': 'people-outline',
  'bi bi-stars': 'star-outline',
  'bi bi-person-workspace': 'briefcase-outline',
  'bi bi-house': 'home-outline',
  'bi bi-bell': 'notifications-outline',
  'bi bi-file-text': 'document-text-outline',
  'bi bi-journal-text': 'document-text-outline',
  'bi bi-clipboard-check': 'clipboard-outline',
  'bi bi-clock-history': 'time-outline',
  'bi bi-card-list': 'list-outline',
  'bi bi-journals': 'book-outline',
  'bi bi-file-earmark-text': 'document-text-outline',
  'bi bi-whatsapp': 'logo-whatsapp',

  // Group Headings
  'bi bi-cart': 'cart-outline',
  'bi bi-telephone-outbound': 'call-outline',
  'bi bi-person-plus': 'person-add-outline',
  'bi bi-clock': 'time-outline',
  'bi bi-diagram-3': 'git-network-outline',
  'bi bi-calendar3': 'calendar-outline',
  'bi bi-person-badge': 'person-circle-outline',
  'bi bi-list-task': 'list-outline',
  'bi bi-person-check': 'checkmark-circle-outline',
  'bi bi-file-earmark-bar-graph': 'stats-chart-outline',
  'bi bi-folder2-open': 'folder-open-outline',
  'bi bi-check2-circle': 'checkmark-done-outline',
  'bi bi-check2-square': 'checkbox-outline',
  'bi bi-calendar-check': 'calendar-check-outline',
};

const getIconName = rawIcon => {
  if (!rawIcon) return 'folder-outline';
  return BOOTSTRAP_ICON_MAP[rawIcon] || 'folder-outline';
};

const nodeHasActiveRoute = (node, activeRoute) => {
  if (!node) return false;
  if ((node.route || node.name) === activeRoute) return true;
  return Array.isArray(node.items) && node.items.some(child => nodeHasActiveRoute(child, activeRoute));
};

export function CustomDrawerContent(props) {
  const insets = useSafeAreaInsets();
  const { user, permissions = [], featureFlags = {}, logout } = useContext(AuthContext);
  const isAdmin =
    user?.role_name?.toLowerCase() === 'admin' || Number(user?.role_id) === 1;

  const activeRoute = props.state.routes[props.state.index]?.name;

  // Expandable state for top-level (SalesHub, Workforce) and sub-groups (LMS, Attendance, etc.)
  const [expandedSections, setExpandedSections] = useState({});
  const [menuSearch, setMenuSearch] = useState('');

  const toggleSection = key => {
    setExpandedSections(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleLogout = async () => {
    if (logout) {
      await logout();
    }
    props.navigation.reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  };

  const query = menuSearch.trim().toLowerCase();

  const filterMenuNode = (node, parentMatched = false) => {
    if (!node) return null;
    if (node.feature_flag && !featureFlags[node.feature_flag]) {
      return null;
    }

    const selfMatches = !query || parentMatched || Boolean(node.title?.toLowerCase().includes(query));

    if (Array.isArray(node.items)) {
      const visibleChildren = node.items
        .map(child => filterMenuNode(child, selfMatches))
        .filter(Boolean);
      if (visibleChildren.length === 0) return null;
      return { ...node, items: visibleChildren };
    }

    // Leaf route node
    if (!isAdmin) {
      if (node.condition && !user?.[node.condition]) return null;
      if (node.roles && (!user?.role_name || !node.roles.includes(user.role_name))) {
        return null;
      }
      if (node.permission && !permissions.includes(node.permission)) return null;
    }

    if (!selfMatches) {
      return null;
    }

    return node;
  };

  const renderChildNode = (node, depth = 1) => {
    const nodeKey = node.key || node.route || node.name || node.title;
    const targetRoute = node.route || node.name;

    if (Array.isArray(node.items)) {
      const hasActiveChild = nodeHasActiveRoute(node, activeRoute);
      const isExpanded = !!expandedSections[nodeKey] || query.length > 0;

      return (
        <View key={nodeKey} className="mb-0.5">
          <TouchableOpacity
            className={`w-full flex-row items-center justify-between px-2.5 py-2.5 rounded-xl ${
              hasActiveChild ? 'bg-[#EEF2FF]/70' : 'bg-transparent'
            }`}
            onPress={() => toggleSection(nodeKey)}
            activeOpacity={0.75}
          >
            <View className="flex-row items-center gap-2.5 flex-1">
              <Ionicons
                name={getIconName(node.icon)}
                size={16}
                color={hasActiveChild ? '#434AFA' : '#52525B'}
              />
              <Text
                className={`text-[13px] font-semibold flex-1 ${
                  hasActiveChild ? 'text-[#434AFA]' : 'text-zinc-800'
                }`}
                numberOfLines={1}
              >
                {node.title}
              </Text>
            </View>
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={hasActiveChild ? '#434AFA' : '#71717A'}
            />
          </TouchableOpacity>

          {isExpanded && (
            <View className="ml-4 pl-3 border-l border-slate-200 mt-0.5 mb-1 gap-0.5">
              {node.items.map(child => renderChildNode(child, depth + 1))}
            </View>
          )}
        </View>
      );
    }

    const isSubActive = activeRoute === targetRoute;
    const showDot = depth >= 2;

    return (
      <TouchableOpacity
        key={nodeKey}
        className={`flex-row items-center gap-2.5 px-2.5 py-2 rounded-xl ${
          isSubActive ? 'bg-[#EEF2FF]' : 'bg-transparent'
        }`}
        activeOpacity={0.75}
        onPress={() => props.navigation.navigate(targetRoute)}
      >
        {showDot ? (
          <View
            className={`w-1.5 h-1.5 rounded-full ${
              isSubActive ? 'bg-[#434AFA]' : 'bg-slate-300'
            }`}
          />
        ) : (
          <Ionicons
            name={getIconName(node.icon)}
            size={16}
            color={isSubActive ? '#434AFA' : '#52525B'}
          />
        )}
        <Text
          className={`text-[12.5px] flex-1 ${
            isSubActive
              ? 'text-[#434AFA] font-semibold'
              : showDot
              ? 'text-zinc-500 font-medium'
              : 'text-zinc-800 font-semibold'
          }`}
          numberOfLines={1}
        >
          {node.title}
        </Text>
      </TouchableOpacity>
    );
  };

  const visibleTopSections = mobileMenuConfig
    .map(section => filterMenuNode(section, false))
    .filter(Boolean);

  return (
    <View className="flex-1 bg-white">
      {/* Drawer Header */}
      <View
        className="flex-row items-center justify-between px-4 pb-3.5 border-b border-slate-100"
        style={{ paddingTop: Math.max(insets.top, 12) + 8 }}
      >
        <View className="flex-row items-center gap-2.5 flex-1 mr-2">
          <View className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 items-center justify-center shadow-sm">
            <Image source={WorkorioMark} className="w-5 h-5" resizeMode="contain" />
          </View>
          <View className="flex-1">
            <Text className="text-[15px] font-bold text-zinc-950 leading-5" numberOfLines={1}>
              Workorio
            </Text>
            <Text className="text-[11px] font-medium text-zinc-500 leading-3.5" numberOfLines={1}>
              CRM &amp; Workspace
            </Text>
          </View>
        </View>

        <TouchableOpacity
          className="w-[34px] h-[34px] rounded-[10px] bg-zinc-50 border border-slate-200 items-center justify-center"
          activeOpacity={0.75}
          onPress={() => props.navigation.closeDrawer()}
        >
          <Ionicons name="close" size={18} color="#3F3F46" />
        </TouchableOpacity>
      </View>

      {/* Drawer Search */}
      <View className="px-3.5 pt-2.5 pb-1.5">
        <View className="h-[38px] rounded-[10px] border border-slate-200 bg-zinc-50/90 px-3 flex-row items-center gap-2">
          <Ionicons name="search-outline" size={15} color="#A1A1AA" />
          <TextInput
            className="flex-1 text-[13px] text-zinc-950 py-0"
            placeholder="Search menu..."
            placeholderTextColor="#A1A1AA"
            value={menuSearch}
            onChangeText={setMenuSearch}
          />
          {menuSearch.length > 0 && (
            <TouchableOpacity onPress={() => setMenuSearch('')}>
              <Ionicons name="close-circle" size={15} color="#A1A1AA" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Main Drawer Body */}
      <DrawerContentScrollView
        {...props}
        className="flex-1"
        showsVerticalScrollIndicator={false}
      >
        <View className="px-3 pb-4">
          <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 px-2 py-2">
            Main Menu
          </Text>

          {visibleTopSections.map(section => {
            const targetRoute = section.route || section.name;

            // Standalone Root Item (Dashboard)
            if (targetRoute && !section.items) {
              const isActive = activeRoute === targetRoute;
              return (
                <View key={section.key} className="mb-2">
                  <TouchableOpacity
                    className={`w-full flex-row items-center gap-3 px-3.5 py-3 rounded-xl ${
                      isActive ? 'bg-[#434AFA]' : 'bg-slate-50 border border-slate-200/80'
                    }`}
                    onPress={() => props.navigation.navigate(targetRoute)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={getIconName(section.icon)}
                      size={18}
                      color={isActive ? '#FFFFFF' : '#52525B'}
                    />
                    <Text
                      className={`text-[13.5px] font-bold flex-1 ${
                        isActive ? 'text-white' : 'text-zinc-800'
                      }`}
                      numberOfLines={1}
                    >
                      {section.title}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            }

            // Expandable Root Group (SalesHub, Workforce)
            if (Array.isArray(section.items)) {
              const hasActiveChild = nodeHasActiveRoute(section, activeRoute);
              const isExpanded = !!expandedSections[section.key] || query.length > 0;

              return (
                <View key={section.key} className="mb-2">
                  <TouchableOpacity
                    className={`w-full flex-row items-center justify-between px-3.5 py-3 rounded-xl border ${
                      isExpanded
                        ? 'bg-white border-zinc-800'
                        : hasActiveChild
                        ? 'bg-[#EEF2FF]/70 border-[#434AFA]/40'
                        : 'bg-white border-transparent'
                    }`}
                    onPress={() => toggleSection(section.key)}
                    activeOpacity={0.8}
                  >
                    <View className="flex-row items-center gap-3 flex-1">
                      <Ionicons
                        name={getIconName(section.icon)}
                        size={18}
                        color={isExpanded || hasActiveChild ? '#18181B' : '#52525B'}
                      />
                      <Text
                        className={`text-[13.5px] font-semibold flex-1 ${
                          isExpanded || hasActiveChild ? 'text-zinc-950' : 'text-zinc-700'
                        }`}
                        numberOfLines={1}
                      >
                        {section.title}
                      </Text>
                    </View>
                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={isExpanded ? '#18181B' : '#71717A'}
                    />
                  </TouchableOpacity>

                  {isExpanded && (
                    <View className="ml-3.5 pl-3 border-l border-slate-200 mt-1.5 mb-1 gap-0.5">
                      {section.items.map(child => renderChildNode(child, 1))}
                    </View>
                  )}
                </View>
              );
            }

            return null;
          })}
        </View>
      </DrawerContentScrollView>

      {/* Drawer Footer */}
      <View
        className="p-3 border-t border-slate-100"
        style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}
      >
        <View className="flex-row items-center gap-2.5 p-2.5 rounded-[14px] bg-zinc-50 border border-slate-200/90">
          <View className="w-9 h-9 rounded-[10px] bg-indigo-50 border border-indigo-200 items-center justify-center">
            <Text className="text-sm font-bold text-[#434AFA]">
              {user?.name ? user.name.substring(0, 1).toUpperCase() : 'U'}
            </Text>
          </View>

          <View className="flex-1">
            <Text className="text-[13px] font-bold text-zinc-950 leading-4" numberOfLines={1}>
              {user?.name || 'User'}
            </Text>
            {user?.email ? (
              <Text className="text-[11px] text-zinc-500 mt-0.5" numberOfLines={1}>
                {user.email}
              </Text>
            ) : (
              <Text className="text-[10px] font-bold uppercase text-[#434AFA] mt-0.5">
                {user?.role_name || 'EMPLOYEE'}
              </Text>
            )}
          </View>

          <TouchableOpacity
            className="w-8 h-8 rounded-[9px] bg-red-50 border border-red-200 items-center justify-center"
            activeOpacity={0.75}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={16} color="#DC2626" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
