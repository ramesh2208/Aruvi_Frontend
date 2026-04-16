import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Platform, Alert, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '@/constants/Config';

export default function AdminProjectEdit() {
    const router = useRouter();
    const { id } = useLocalSearchParams<{ id: string }>();
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [originalName, setOriginalName] = useState('');
    const [originalDescription, setOriginalDescription] = useState('');
    const [loading, setLoading] = useState(true);

    // Check if there are any changes
    const hasChanges = name.trim() !== originalName.trim() || 
                      description.trim() !== originalDescription.trim();

    const fetchProject = async () => {
        try {
            const res = await fetch(`${API_URL}/admin/projects/${id}`);
            if (res.ok) {
                const data = await res.json();
                const projectName = data.name || '';
                const projectDesc = data.description || '';
                setName(projectName);
                setDescription(projectDesc);
                setOriginalName(projectName);
                setOriginalDescription(projectDesc);
            } else {
                const err = await res.json();
                Alert.alert('Error', err.detail || 'Failed to load project');
            }
        } catch (e) {
            console.error(e);
            Alert.alert('Error', 'Network error while loading project');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (id) fetchProject();
    }, [id]);

    const confirmSave = () => {
        Alert.alert('Confirm Save', 'Are you sure you want to save changes to this project?', [
            { text: 'No', style: 'cancel' },
            { text: 'Yes', onPress: handleSave }
        ]);
    };

    const confirmDiscard = () => {
        Alert.alert('Confirm', 'Are you sure you want to discard changes and go back?', [
            { text: 'No', style: 'cancel' },
            { text: 'Yes', onPress: () => router.back() }
        ]);
    };

    const handleSave = async () => {
        if (!name.trim()) {
            Alert.alert('Required', 'Project name cannot be empty');
            return;
        }
        try {
            const res = await fetch(`${API_URL}/admin/projects/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, description }),
            });
            if (res.ok) {
                Alert.alert('Success', 'Project updated');
                router.back(); // go back to list
            } else {
                const err = await res.json();
                Alert.alert('Error', err.detail || 'Failed to update project');
            }
        } catch (e) {
            console.error(e);
            Alert.alert('Error', 'Network error while updating');
        }
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#3B82F6" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Ionicons name="arrow-back" size={24} color="#111" onPress={confirmDiscard} />
                <Text style={styles.title}>Edit Project</Text>
            </View>
            <TextInput
                style={styles.input}
                placeholder="Project Name"
                value={name}
                onChangeText={setName}
            />
            <TextInput
                style={[styles.input, { height: 120 }]}
                placeholder="Description (optional)"
                value={description}
                onChangeText={setDescription}
                multiline
            />
            <TouchableOpacity 
                style={[styles.button, !hasChanges && styles.disabledButton]} 
                onPress={hasChanges ? confirmSave : undefined}
                disabled={!hasChanges}
            >
                <Text style={[styles.buttonText, !hasChanges && styles.disabledButtonText]}>
                    {hasChanges ? 'Save' : 'No Changes'}
                </Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8FAFC', paddingTop: Platform.OS === 'ios' ? 60 : 40, paddingHorizontal: 20 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
    title: { marginLeft: 12, fontSize: 22, fontWeight: '700', color: '#111827' },
    input: { backgroundColor: '#FFF', padding: 12, borderRadius: 8, marginBottom: 16, borderWidth: 1, borderColor: '#E5E7EB' },
    button: { backgroundColor: '#3B82F6', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
    disabledButton: { backgroundColor: '#9CA3AF' },
    buttonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
    disabledButtonText: { color: '#E5E7EB' },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
