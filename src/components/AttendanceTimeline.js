import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { useSelector } from 'react-redux';

const AttendanceTimeline = () => {
    const { movements } = useSelector(state => state.attendance);

    const flattenedMovements = useMemo(() => {
        if (!movements || typeof movements !== 'object' || Object.keys(movements).length === 0) {
            return [];
        }

        // 1. Collect ALL movements from the object values
        const all = [];
        Object.values(movements).forEach(typeGroup => {
            if (Array.isArray(typeGroup)) {
                typeGroup.forEach(m => all.push(m));
            }
        });

        // 2. Sort by time ASC
        all.sort((a, b) => new Date(a.time) - new Date(b.time));

        // 3. Hydrate cycle numbers logic mirroring exactly the web blade implementation
        return all.map(currentMovement => {
            const type = currentMovement.movement_type;
            const typeMovements = movements[type] || [];

            let cycleCount = 0;
            let computedCycle = 1;

            for (let i = 0; i < typeMovements.length; i++) {
                const m = typeMovements[i];
                if (type === 'break') {
                    if (m.movement_action === 'start') {
                        cycleCount++;
                        computedCycle = cycleCount;
                    }
                } else {
                    if (m.movement_action === 'in') {
                        cycleCount++;
                        computedCycle = cycleCount;
                    }
                }

                if (m.id === currentMovement.id) {
                    break;
                }
            }

            // Format simple Time (HH:MM AM/PM)
            let timeStr = '-';
            try {
                const d = new Date(currentMovement.time);
                timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
            } catch (e) {
                timeStr = currentMovement.time || '-';
            }

            return {
                ...currentMovement,
                cycleNumber: computedCycle,
                formattedTime: timeStr
            };
        });
    }, [movements]);

    const isPositiveAction = (action) => {
        const act = String(action).toLowerCase();
        return act === 'in' || act === 'start';
    };

    const formatTypeLabel = (type) => {
        if (!type) return 'Activity';
        return type.charAt(0).toUpperCase() + type.slice(1).toLowerCase();
    };

    if (flattenedMovements.length === 0) {
        return null; // Hide the component if no activity today yet
    }

    return (
        <View className="px-4 pt-5 pb-8">
            <View className="flex-row items-center justify-between mb-3">
                <Text className="text-[15px] font-bold text-slate-900 tracking-tight">Activity Timeline</Text>
                <View className="px-2.5 py-1 rounded-full bg-slate-100">
                    <Text className="text-[11px] font-semibold text-slate-600">
                        {flattenedMovements.length} Events
                    </Text>
                </View>
            </View>

            <View className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
                {flattenedMovements.map((item, index) => {
                    const isPositive = isPositiveAction(item.movement_action);
                    const isLast = index === flattenedMovements.length - 1;
                    const actionWord = item.movement_action.charAt(0).toUpperCase() + item.movement_action.slice(1);

                    return (
                        <View key={item.id || index} className="flex-row">
                            {/* Left Vertical Rail */}
                            <View className="items-center mr-3.5 w-4">
                                <View
                                    className={`w-3 h-3 rounded-full mt-1.5 border-2 border-white shadow-sm ${
                                        isPositive ? 'bg-emerald-500' : 'bg-rose-500'
                                    }`}
                                />
                                {!isLast && (
                                    <View className="w-[2px] flex-1 bg-slate-200 my-1" />
                                )}
                            </View>

                            {/* Content Row */}
                            <View className={`flex-1 flex-row items-center justify-between ${isLast ? 'pb-0' : 'pb-4'}`}>
                                <View className="flex-1 mr-2">
                                    <View className="flex-row items-center gap-2">
                                        <Text className="text-[14px] font-bold text-slate-900">
                                            {formatTypeLabel(item.movement_type)} · {actionWord}
                                        </Text>
                                        <View className="px-2 py-0.5 rounded-full bg-indigo-50">
                                            <Text className="text-[10.5px] font-bold text-[#434AFA]">
                                                #{item.cycleNumber}
                                            </Text>
                                        </View>
                                    </View>
                                    <Text className={`text-[11.5px] font-semibold mt-0.5 ${
                                        isPositive ? 'text-emerald-600' : 'text-rose-600'
                                    }`}>
                                        {isPositive ? 'Session Started' : 'Session Ended'}
                                    </Text>
                                </View>

                                <Text className="text-[13px] font-bold text-slate-800">
                                    {item.formattedTime}
                                </Text>
                            </View>
                        </View>
                    );
                })}
            </View>
        </View>
    );
};

export default AttendanceTimeline;
