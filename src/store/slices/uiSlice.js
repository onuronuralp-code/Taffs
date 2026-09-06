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

// Load saved patient names from localStorage for persistence across refreshes
const loadSavedPatientNames = () => {
  try {
    const stored = localStorage.getItem('dental_patientNames');
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
};

const initialState = {
  selectedConversationId: null,
  selectedPatientId: null,
  sidebarCollapsed: false,
  activeModal: null, // 'addNote' | 'updateStatus' | 'scheduleFollowUp' | 'redirectDoctor' | null
  searchQuery: '',
  sentMessages: loadSentMessages(),
  tempDoctorNotes: {},
  tempAssignedDoctors: {},
  tempPatientNames: loadSavedPatientNames(),
  tempTreatments: {},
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
    addTempDoctorNote: (state, action) => {
      const { sessionId, note } = action.payload;
      state.tempDoctorNotes[sessionId] = note;
    },
    addTempAssignedDoctor: (state, action) => {
      const { sessionId, doctorName } = action.payload;
      state.tempAssignedDoctors[sessionId] = doctorName;
    },
    addTempPatientName: (state, action) => {
      const { patientId, name } = action.payload;
      state.tempPatientNames[patientId] = name;
      try {
        localStorage.setItem('dental_patientNames', JSON.stringify(state.tempPatientNames));
      } catch { /* ignore */ }
    },
    addTempTreatment: (state, action) => {
      const { sessionId, treatment } = action.payload;
      state.tempTreatments[sessionId] = treatment;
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
  addTempDoctorNote,
  addTempAssignedDoctor,
  addTempPatientName,
  addTempTreatment,
} = uiSlice.actions;

export default uiSlice.reducer;
