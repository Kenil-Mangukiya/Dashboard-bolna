import { useState, useEffect, useRef } from 'react';

const Home = () => {
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [mobileError, setMobileError] = useState('');
  const [callHistory, setCallHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalCalls: 0,
    limit: 20,
    hasNextPage: false,
    hasPrevPage: false
  });
  const [statistics, setStatistics] = useState({
    totalCalls: 0,
    todayCalls: 0,
    totalCost: '0.00'
  });
  const [selectedTranscript, setSelectedTranscript] = useState(null);
  const [playingAudio, setPlayingAudio] = useState(null);
  const [toast, setToast] = useState(null);
  const [isCalling, setIsCalling] = useState(false);
  const audioRefs = useRef({});
  const languageSelectRef = useRef(null);

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

  const languages = [
    { value: 'hindi', label: 'Hindi' },
    { value: 'gujarati', label: 'Gujarati' },
    { value: 'marathi', label: 'Marathi' }
  ];

  // Fetch call history and statistics from API
  useEffect(() => {
    fetchCallHistory(1);
    fetchStatistics();
  }, []);

  const fetchCallHistory = async (page = 1) => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/call-history?page=${page}&limit=20`);
      const result = await response.json();
      
      if (result.success && result.data) {
        // Handle both nested and flat response structures
        if (Array.isArray(result.data)) {
          // Old format - no pagination
          setCallHistory(result.data);
        } else if (result.data.data) {
          // New format with pagination
          setCallHistory(result.data.data);
          if (result.data.pagination) {
            setPagination(result.data.pagination);
          }
        } else {
          setCallHistory([]);
        }
      }
    } catch (error) {
      console.error('Error fetching call history:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStatistics = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/statistics`);
      const result = await response.json();
      
      if (result.success && result.data) {
        setStatistics(result.data);
      }
    } catch (error) {
      console.error('Error fetching statistics:', error);
    }
  };

  const validateMobileNumber = (number) => {
    // Must start with + and have country code followed by 10 digits
    const mobileRegex = /^\+[1-9]\d{1,3}\d{10}$/;
    return mobileRegex.test(number);
  };

  const handleMobileChange = (e) => {
    let value = e.target.value;
    
    // Remove any spaces or special characters except + and digits
    value = value.replace(/[^\d+]/g, '');
    
    // Format the phone number based on different scenarios
    if (value.startsWith('+')) {
      // Already has +, keep as is
      value = value;
    } else if (value.startsWith('91') && value.length > 2) {
      // Starts with 91 but no +, add +
      value = '+' + value;
    } else if (/^\d{10}$/.test(value)) {
      // Only 10 digits, add +91
      value = '+91' + value;
    } else if (/^\d+$/.test(value) && value.length < 10) {
      // Less than 10 digits, wait for more input (don't add +91 yet)
      value = value;
    } else if (/^\d+$/.test(value) && value.length >= 10) {
      // 10 or more digits without +, add +91
      value = '+91' + value;
    }
    
    setMobileNumber(value);
    
    if (value && !validateMobileNumber(value)) {
      setMobileError('Mobile number must start with + followed by country code and 10 digits (e.g., +919876543210)');
    } else {
      setMobileError('');
    }
  };

  // Show toast notification
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const handleCallNow = async () => {
    if (!selectedLanguage) {
      showToast('Please select a language first', 'error');
      return;
    }
    
    if (!mobileNumber) {
      showToast('Please enter a mobile number', 'error');
      return;
    }
    
    if (!validateMobileNumber(mobileNumber)) {
      setMobileError('Please enter a valid mobile number with country code');
      showToast('Please enter a valid mobile number with country code', 'error');
      return;
    }
    
    try {
      setIsCalling(true);
      
      const response = await fetch(`${API_BASE_URL}/make-call`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          language: selectedLanguage,
          recipient_phone_number: mobileNumber
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        showToast('Call initiated successfully!', 'success');
        // Reset form
        setMobileNumber('');
        setSelectedLanguage('');
        // Refresh call history and statistics after a delay
        setTimeout(() => {
          fetchCallHistory(pagination.currentPage);
          fetchStatistics();
        }, 2000);
      } else {
        showToast(result.message || 'Failed to initiate call', 'error');
      }
    } catch (error) {
      console.error('Error making call:', error);
      showToast('Failed to initiate call. Please try again.', 'error');
    } finally {
      setIsCalling(false);
    }
  };

  const handlePlayPause = (callId, recordingUrl) => {
    if (!recordingUrl) {
      alert('No recording available for this call');
      return;
    }

    // Create audio element if it doesn't exist
    if (!audioRefs.current[callId]) {
      audioRefs.current[callId] = new Audio(recordingUrl);
      audioRefs.current[callId].addEventListener('ended', () => {
        setPlayingAudio(null);
      });
    }

    const audio = audioRefs.current[callId];

    if (playingAudio === callId) {
      // Pause
      audio.pause();
      setPlayingAudio(null);
    } else {
      // Pause any other playing audio
      if (playingAudio && audioRefs.current[playingAudio]) {
        audioRefs.current[playingAudio].pause();
        audioRefs.current[playingAudio].currentTime = 0;
      }
      // Play this audio
      audio.play();
      setPlayingAudio(callId);
    }
  };

  const handleViewTranscript = (transcript) => {
    if (!transcript) {
      alert('No transcript available for this call');
      return;
    }
    setSelectedTranscript(transcript);
  };

  const closeTranscript = () => {
    setSelectedTranscript(null);
  };

  // Format date and time in Indian Standard Time (IST)
  const formatDateTime = (dateTimeString) => {
    if (!dateTimeString) return 'N/A';
    
    try {
      // If it's already a formatted string from backend, return as is
      if (typeof dateTimeString === 'string' && dateTimeString.includes('/')) {
        return dateTimeString;
      }
      
      // Otherwise, parse and convert to IST
      const date = new Date(dateTimeString);
      if (isNaN(date.getTime())) return dateTimeString;
      
      // Convert to Indian Standard Time (IST) using toLocaleString
      const istString = date.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      });
      
      return istString;
    } catch (error) {
      return dateTimeString;
    }
  };

  // Format currency in INR format
  const formatCurrency = (amount) => {
    if (!amount && amount !== 0) return '₹0.00';
    
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount)) return '₹0.00';
    
    // Format with thousand separators and 2 decimal places
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(numAmount);
  };

  // Parse transcript into messages
  const parseTranscript = (transcript) => {
    if (!transcript) return [];
    
    const messages = [];
    const lines = transcript.split('\n').filter(line => line.trim());
    
    lines.forEach(line => {
      if (line.startsWith('assistant:')) {
        const message = line.replace('assistant:', '').trim().replace(/^["']|["']$/g, '');
        if (message) {
          messages.push({ sender: 'agent', text: message });
        }
      } else if (line.startsWith('user:')) {
        const message = line.replace('user:', '').trim();
        if (message) {
          messages.push({ sender: 'user', text: message });
        }
      }
    });
    
    return messages;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Bolna Call Center</h1>
          <p className="text-gray-600">Make calls and manage your call history</p>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Total Calls Card */}
          <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-indigo-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 mb-1">Total Calls</p>
                <p className="text-3xl font-bold text-gray-900">{statistics.totalCalls}</p>
              </div>
              <div className="bg-indigo-100 rounded-full p-3">
                <svg className="w-8 h-8 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Today Calls Card */}
          <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 mb-1">Today Calls</p>
                <p className="text-3xl font-bold text-gray-900">{statistics.todayCalls}</p>
              </div>
              <div className="bg-green-100 rounded-full p-3">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Total Cost Card */}
          <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 mb-1">Total Cost</p>
                <p className="text-3xl font-bold text-gray-900">{formatCurrency(statistics.totalCost)}</p>
              </div>
              <div className="bg-purple-100 rounded-full p-3 flex items-center justify-center">
                <span className="text-3xl font-bold text-purple-600">₹</span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8 mb-8">
          {/* Language Selection */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Select Language
            </label>
            <select
              ref={languageSelectRef}
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              onKeyDown={(e) => {
                // Space key to open dropdown
                if (e.key === ' ' || e.key === 'Spacebar') {
                  e.preventDefault();
                  if (languageSelectRef.current) {
                    languageSelectRef.current.focus();
                    // Trigger click to open dropdown
                    const event = new MouseEvent('mousedown', {
                      bubbles: true,
                      cancelable: true,
                      view: window
                    });
                    languageSelectRef.current.dispatchEvent(event);
                  }
                }
                // Enter key to confirm selection
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (languageSelectRef.current && languageSelectRef.current.value) {
                    setSelectedLanguage(languageSelectRef.current.value);
                    languageSelectRef.current.blur();
                  }
                }
              }}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all duration-200 bg-white text-gray-900 font-medium"
            >
              <option value="">Choose a language...</option>
              {languages.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {/* Mobile Number Input - Only show when language is selected */}
          {selectedLanguage && (
            <div className="mb-6 animate-fadeIn">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Mobile Number (with Country Code)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={mobileNumber}
                  onChange={handleMobileChange}
                  placeholder="+919876543210"
                  className={`w-full px-4 py-3 border-2 rounded-lg focus:ring-2 focus:ring-indigo-500 transition-all duration-200 bg-white text-gray-900 font-medium ${
                    mobileError ? 'border-red-500' : 'border-gray-300 focus:border-indigo-500'
                  }`}
                />
                {mobileError && (
                  <p className="mt-2 text-sm text-red-600 flex items-center">
                    <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    {mobileError}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Call Now Button - Only show when language and valid mobile are present */}
          {selectedLanguage && mobileNumber && !mobileError && (
            <div className="mb-6 animate-fadeIn">
              <button
                onClick={handleCallNow}
                disabled={isCalling}
                className={`w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold py-3 px-6 rounded-lg transform transition-all duration-200 shadow-lg hover:shadow-xl flex items-center justify-center gap-2 ${
                  isCalling 
                    ? 'opacity-50 cursor-not-allowed' 
                    : 'hover:from-indigo-700 hover:to-purple-700 hover:scale-105'
                }`}
              >
                {isCalling ? (
                  <>
                    <div className="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    <span>Calling...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                    Call Now
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Call History Table */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          <div className="px-6 sm:px-8 py-6 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900">Call History</h2>
            <p className="text-gray-600 mt-1">View all your previous calls</p>
          </div>
          
          {loading ? (
            <div className="p-8 text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
              <p className="mt-4 text-gray-600">Loading call history...</p>
            </div>
          ) : callHistory.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-gray-600">No call history available</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold uppercase tracking-wider">Call Time</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold uppercase tracking-wider">Agent Name</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold uppercase tracking-wider">Duration</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold uppercase tracking-wider">Customer Phone</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold uppercase tracking-wider">Agent Number</th>
                    <th className="px-6 py-4 text-center text-sm font-semibold uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {callHistory.map((call) => (
                    <tr key={call.id} className="hover:bg-gray-50 transition-colors duration-150">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {call.call_time || 'N/A'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{call.agent_name || 'Unknown'}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-3 py-1 inline-flex text-sm leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                          {call.duration || '0s'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{call.customer_phone || 'N/A'}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{call.agent_number || 'N/A'}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center gap-2">
                          {/* Audio Play/Pause Button */}
                          <button
                            onClick={() => handlePlayPause(call.id, call.recording_url)}
                            disabled={!call.recording_url || call.recording_url.trim() === ''}
                            className={`p-2 rounded-lg transition-colors duration-200 ${
                              call.recording_url && call.recording_url.trim() !== ''
                                ? playingAudio === call.id
                                  ? 'bg-red-500 hover:bg-red-600 text-white'
                                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                            }`}
                            title={call.recording_url && call.recording_url.trim() !== '' ? (playingAudio === call.id ? 'Pause' : 'Play') : 'No recording available for this call'}
                          >
                            {playingAudio === call.id ? (
                              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                              </svg>
                            ) : (
                              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                              </svg>
                            )}
                          </button>
                          
                          {/* View Transcript Button */}
                          <button
                            onClick={() => handleViewTranscript(call.transcript)}
                            disabled={!call.transcript}
                            className={`px-4 py-2 rounded-lg font-medium transition-colors duration-200 ${
                              call.transcript
                                ? 'bg-purple-600 hover:bg-purple-700 text-white'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                            }`}
                            title={call.transcript ? 'View Transcript' : 'No transcript available'}
                          >
                            View Transcript
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          
          {/* Pagination Controls */}
          {!loading && callHistory.length > 0 && pagination.totalPages > 0 && (
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between flex-wrap gap-4">
              <div className="text-sm text-gray-700">
                Showing <span className="font-medium">
                  {pagination.totalCalls > 0 ? (pagination.currentPage - 1) * pagination.limit + 1 : 0}
                </span> to{' '}
                <span className="font-medium">
                  {Math.min(pagination.currentPage * pagination.limit, pagination.totalCalls || callHistory.length)}
                </span>{' '}
                of <span className="font-medium">{pagination.totalCalls || callHistory.length}</span> calls
              </div>
              {pagination.totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchCallHistory(pagination.currentPage - 1)}
                    disabled={!pagination.hasPrevPage || pagination.currentPage <= 1}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors duration-200 ${
                      pagination.hasPrevPage && pagination.currentPage > 1
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                  >
                    Previous
                  </button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, pagination.totalPages || 1) }, (_, i) => {
                      let pageNum;
                      if ((pagination.totalPages || 1) <= 5) {
                        pageNum = i + 1;
                      } else if (pagination.currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (pagination.currentPage >= (pagination.totalPages || 1) - 2) {
                        pageNum = (pagination.totalPages || 1) - 4 + i;
                      } else {
                        pageNum = pagination.currentPage - 2 + i;
                      }
                      return (
                        <button
                          key={pageNum}
                          onClick={() => fetchCallHistory(pageNum)}
                          className={`px-3 py-2 rounded-lg font-medium transition-colors duration-200 ${
                            pagination.currentPage === pageNum
                              ? 'bg-indigo-600 text-white'
                              : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => fetchCallHistory(pagination.currentPage + 1)}
                    disabled={!pagination.hasNextPage || pagination.currentPage >= (pagination.totalPages || 1)}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors duration-200 ${
                      pagination.hasNextPage && pagination.currentPage < (pagination.totalPages || 1)
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Transcript Modal */}
        {selectedTranscript && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 animate-fadeIn">
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col">
              <div className="sticky top-0 bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-4 rounded-t-2xl flex justify-between items-center">
                <h3 className="text-2xl font-bold">Call Transcript</h3>
                <button
                  onClick={closeTranscript}
                  className="text-white hover:text-gray-200 transition-colors duration-200"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                <div className="space-y-4">
                  {parseTranscript(selectedTranscript).map((message, index) => (
                    <div
                      key={index}
                      className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                          message.sender === 'user'
                            ? 'bg-green-500 text-white'
                            : 'bg-white text-gray-800 shadow-md'
                        }`}
                      >
                        <div className="text-xs font-semibold mb-1 opacity-75">
                          {message.sender === 'user' ? 'You' : 'Agent'}
                        </div>
                        <div className="text-sm whitespace-pre-wrap">{message.text}</div>
                      </div>
                    </div>
                  ))}
                  {parseTranscript(selectedTranscript).length === 0 && (
                    <div className="text-center text-gray-500 py-8">
                      No transcript messages found
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-6 left-6 z-50 animate-fadeIn ${
          toast.type === 'success' 
            ? 'bg-green-500' 
            : 'bg-red-500'
        } text-white px-6 py-4 rounded-lg shadow-2xl flex items-center gap-3 min-w-[300px] max-w-md`}>
          <div className="flex-shrink-0">
            {toast.type === 'success' ? (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            )}
          </div>
          <p className="font-medium">{toast.message}</p>
          <button
            onClick={() => setToast(null)}
            className="ml-auto flex-shrink-0 text-white hover:text-gray-200 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};

export default Home;
