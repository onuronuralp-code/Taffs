import { createSlice } from '@reduxjs/toolkit';

// Load sentMessages from localStorage for persistence across refreshes
const loadSentMessages = () => {
  const defaultStaffMessages = [
    'Merhaba, banko personeliyim.',
    'Merhaba, banko personelliyim.',
    'kes',
    'noluyo',
    'selam',
    'test banko'
  ];
  try {
    const stored = localStorage.getItem('dental_sentMessages');
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.from(new Set([...defaultStaffMessages, ...parsed]));
  } catch {
    return defaultStaffMessages;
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

// Load saved session files from localStorage
const loadSessionFiles = () => {
  try {
    const stored = localStorage.getItem('dental_session_files');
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
  sessionFiles: loadSessionFiles(),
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
      const { sessionId, note, role } = action.payload;
      state.tempDoctorNotes[sessionId] = { note, role };
    },
    addTempAssignedDoctor: (state, action) => {
      const { sessionId, doctorName } = action.payload;
      state.tempAssignedDoctors[sessionId] = doctorName;
    },
    addTempPatientName: (state, action) => {
      const { patientId, sessionId, name } = action.payload;
      if (patientId) state.tempPatientNames[patientId] = name;
      if (sessionId) state.tempPatientNames[sessionId] = name;
      try {
        localStorage.setItem('dental_patientNames', JSON.stringify(state.tempPatientNames));
      } catch { /* ignore */ }
    },
    addTempTreatment: (state, action) => {
      const { sessionId, treatment } = action.payload;
      state.tempTreatments[sessionId] = treatment;
    },
    addSessionFile: (state, action) => {
      const { sessionId, file } = action.payload;
      if (!state.sessionFiles[sessionId]) {
        state.sessionFiles[sessionId] = [];
      }
      state.sessionFiles[sessionId].push(file);
      try {
        localStorage.setItem('dental_session_files', JSON.stringify(state.sessionFiles));
      } catch { /* ignore */ }
    },
    removeSessionFile: (state, action) => {
      const { sessionId, fileId } = action.payload;
      if (state.sessionFiles[sessionId]) {
        state.sessionFiles[sessionId] = state.sessionFiles[sessionId].filter(f => f.id !== fileId);
        try {
          localStorage.setItem('dental_session_files', JSON.stringify(state.sessionFiles));
        } catch { /* ignore */ }
      }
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
  addSessionFile,
  removeSessionFile,
} = uiSlice.actions;

export default uiSlice.reducer;
