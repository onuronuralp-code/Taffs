import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  selectedConversationId: null,
  selectedPatientId: null,
  sidebarCollapsed: false,
  activeModal: null, // 'addNote' | 'updateStatus' | 'scheduleFollowUp' | 'redirectDoctor' | null
  searchQuery: '',
  sentMessages: [],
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
