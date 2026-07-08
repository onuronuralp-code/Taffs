import { createSlice } from '@reduxjs/toolkit';

// Load sentMessages from localStorage for persistence across refreshes
const loadSentMessages = () => {
  try {
    const stored = localStorage.getItem('dental_sentMessages');
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
};

const initialState = {
  selectedConversationId: null,
  selectedPatientId: null,
  sidebarCollapsed: false,
  activeModal: null, // 'addNote' | 'updateStatus' | 'scheduleFollowUp' | 'redirectDoctor' | null
  searchQuery: '',
  sentMessages: loadSentMessages(),
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setSelectedConversation: (state, action) => {
      state.selectedConversationId = action.payload;
    },
    setSelectedPatient: (state, action) => {
      state.selectedPatientId = action.payload;
    },
    toggleSidebar: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    openModal: (state, action) => {
      state.activeModal = action.payload;
    },
    closeModal: (state) => {
      state.activeModal = null;
    },
    setSearchQuery: (state, action) => {
      state.searchQuery = action.payload;
    },
    addSentMessage: (state, action) => {
      state.sentMessages.push(action.payload);
      try {
        localStorage.setItem('dental_sentMessages', JSON.stringify(state.sentMessages));
      } catch { /* ignore */ }
    },
  },
});

export const {
  setSelectedConversation,
  setSelectedPatient,
  toggleSidebar,
  openModal,
  closeModal,
  setSearchQuery,
  addSentMessage,
} = uiSlice.actions;

export default uiSlice.reducer;
