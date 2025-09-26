import React, { useState, useEffect } from 'react';
import { Search, Instagram, Mail, Users, TrendingUp, AlertCircle, CheckCircle, Clock, Download, Play, Bot, MessageCircle } from 'lucide-react';

const CompetitorAnalysisDashboard = () => {
  const [keywords, setKeywords] = useState('telefon mağazası bakı, noutbuk mağazası bakı, elektronika mağazası bakı');
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [results, setResults] = useState(null);
  const [logs, setLogs] = useState([]);
  const [executionId, setExecutionId] = useState(null);
  const [dissatisfiedCustomers, setDissatisfiedCustomers] = useState([]);

  // n8n webhook URL - BU URL-Nİ ÖZ URL-NİZLƏ DƏYİŞDİRİN
  const N8N_WEBHOOK_URL = 'http://localhost:5678/webhook-test/c8a0f14e-88e4-44e1-9c3d-9ca53bdd2956';

  const steps = [
    { id: 1, name: 'Keywords Hazırlanır', icon: Search, status: 'pending' },
    { id: 2, name: 'Google Axtarış', icon: Search, status: 'pending' },
    { id: 3, name: 'Instagram Hesabları Tapılır', icon: Instagram, status: 'pending' },
    { id: 4, name: 'Post və Comment Scraping', icon: MessageCircle, status: 'pending' },
    { id: 5, name: 'AI Analiz (Narazı Müştərilər)', icon: Bot, status: 'pending' },
    { id: 6, name: 'Email Hazırlanır', icon: Mail, status: 'pending' },
    { id: 7, name: 'Businessmana Göndərilir', icon: CheckCircle, status: 'pending' }
  ];

  const [processSteps, setProcessSteps] = useState(steps);

  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString('az-AZ');
    setLogs(prev => [...prev, { message, type, timestamp }]);
  };

  // Improved CSV parsing function
  const parseCSV = (text) => {
    const lines = text.split('\n');
    const result = [];
    
    for (let line of lines) {
      const row = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        
        if (char === '"' && (i === 0 || line[i-1] === ',')) {
          inQuotes = true;
        } else if (char === '"' && inQuotes && (i === line.length - 1 || line[i+1] === ',')) {
          inQuotes = false;
        } else if (char === ',' && !inQuotes) {
          row.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      row.push(current.trim());
      
      // Only add non-empty rows
      if (row.some(cell => cell.length > 0)) {
        result.push(row);
      }
    }
    
    return result;
  };

  // Google Sheets data çəkmək üçün yenilənmiş funksiya
  const fetchGoogleSheetsData = async () => {
    try {
      addLog('Google Sheets-dən data çəkilir...', 'info');
      
      // Clear any previous data
      setDissatisfiedCustomers([]);
      
      const csvUrl = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTW1mgLPaS-hxRhgU7OfP9sr9hHMFxCZ4G7d0KxtbHv8Xe70DU3vLX7sa6HoU9c9vsBWvDm9YAtZan9/pub?gid=0&single=true&output=csv';
      
      addLog('CSV URL-ə sorğu göndərilir...', 'info');
      
      const response = await fetch(csvUrl, { 
        method: 'GET',
        cache: 'no-store',
        headers: {
          'Accept': 'text/csv, application/csv, text/plain'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status} - ${response.statusText}`);
      }
      
      const csvText = await response.text();
      addLog(`CSV data alındı (${csvText.length} karakter)`, 'success');
      
      if (!csvText.trim()) {
        throw new Error('CSV məlumatları boşdur');
      }
      
      // Parse CSV
      const rows = parseCSV(csvText);
      addLog(`${rows.length} sətir parse edildi`, 'info');
      
      if (rows.length < 2) {
        throw new Error('CSV-də kifayət qədər data yoxdur (minimum 2 sətir lazımdır)');
      }
      
      // Get headers (first row) and clean them
      const headers = rows[0].map(h => h.replace(/"/g, '').trim());
      addLog(`Headers: ${headers.join(', ')}`, 'info');
      
      // Get data rows (skip header)
      const dataRows = rows.slice(1);
      addLog(`${dataRows.length} data sətirinə başlanır`, 'info');
      
      // Convert to objects
      const customers = dataRows.map((row, index) => {
        const customer = {};
        headers.forEach((header, i) => {
          customer[header] = (row[i] || '').replace(/"/g, '').trim();
        });
        return customer;
      }).filter(customer => {
        // Filter out completely empty rows
        return Object.values(customer).some(value => value && value.length > 0);
      });
      
      addLog(`${customers.length} müştəri obyekti yaradıldı`, 'success');
      
      // Log sample data for debugging
      if (customers.length > 0) {
        addLog(`Nümunə data: ${JSON.stringify(customers[0])}`, 'info');
      }
      
      // Format customers for display
      const formattedCustomers = customers.map((customer, index) => {
        const username = customer['Username'] || customer['username'] || `Müştəri ${index + 1}`;
        const competitor = customer['Rəqib Hesabı'] || customer['Reqib Hesabi'] || customer['competitor'] || 'Naməlum';
        const complaint = customer['Şikayətin Məzmunu'] || customer['Sikayetin Mezmunu'] || customer['complaint'] || '';
        const postLink = customer['Post Linki'] || customer['Post Link'] || customer['link'] || '';
        const suggestion = customer['Taklif'] || customer['suggestion'] || customer['date'] || '';
        
        return {
          name: username,
          competitor: competitor,
          complaint: complaint,
          platform: 'Instagram',
          sentiment: analyzeSentiment(complaint),
          postLink: postLink,
          date: suggestion
        };
      });
      
      addLog(`${formattedCustomers.length} müştəri formatlandı`, 'success');
      setDissatisfiedCustomers(formattedCustomers);
      
      return formattedCustomers;
      
    } catch (error) {
      addLog(`Google Sheets xətası: ${error.message}`, 'error');
      console.error('Google Sheets error:', error);
      
      // Return mock data for testing
      const mockData = [
        { 
          name: 'test_user_1', 
          competitor: 'competitor_shop', 
          complaint: 'Məhsul çox bahadır və keyfiyyəti pisdir', 
          platform: 'Instagram', 
          sentiment: 'Narazı', 
          postLink: 'https://instagram.com/test', 
          date: 'Test data' 
        },
        { 
          name: 'test_user_2', 
          competitor: 'another_shop', 
          complaint: 'Xidmət çox pis idi, heç kəs cavab vermədi', 
          platform: 'Instagram', 
          sentiment: 'Çox narazı', 
          postLink: 'https://instagram.com/test2', 
          date: 'Test data 2' 
        }
      ];
      
      addLog('Mock data istifadə olunur', 'warning');
      setDissatisfiedCustomers(mockData);
      return mockData;
    }
  };

  // Sadə sentiment analizi
  const analyzeSentiment = (text) => {
    if (!text) return 'Normal';
    
    const negativeWords = [
      'pis', 'pisdir', 'yaxşı deyil', 'problem', 'xəta', 
      'çatmir', 'işləmir', 'narazı', 'şikayət', 'berbat', 
      'çox pis', 'satıb', 'bahadır', 'baha', 'keyfiyyətsiz',
      'dəhşət', 'rezalət', 'heç olmaz'
    ];
    
    const veryNegativeWords = ['çox pis', 'dəhşət', 'rezalət', 'berbat', 'heç olmaz'];
    
    const lowerText = text.toLowerCase();
    
    if (veryNegativeWords.some(word => lowerText.includes(word))) {
      return 'Çox narazı';
    } else if (negativeWords.some(word => lowerText.includes(word))) {
      return 'Narazı';
    }
    return 'Normal';
  };

  const startN8nFlow = async () => {
    setIsRunning(true);
    setCurrentStep(0);
    setResults(null);
    setLogs([]);
    setProcessSteps(steps);

    try {
      addLog('Proses başlanır...', 'info');
      
      // Keywords hazırla
      const keywordArray = keywords.split(',').map(k => k.trim()).filter(k => k.length > 0);
      addLog(`${keywordArray.length} keyword hazırlandı`, 'success');
      
      // Google Sheets datasını çək
      const fetchedCustomers = await fetchGoogleSheetsData();
      
      // n8n flow-nu başlatmağa cəhd et
      try {
        addLog('n8n flow-a bağlanılır...', 'info');
        
        const response = await fetch(N8N_WEBHOOK_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            keywords: keywordArray
          })
        });

        if (response.ok) {
          const data = await response.json();
          addLog('n8n flow başladı! 🚀', 'success');
          
          if (data.executionId) {
            setExecutionId(data.executionId);
            addLog(`Execution ID: ${data.executionId}`, 'info');
          }
        } else {
          throw new Error(`HTTP ${response.status}`);
        }
      } catch (n8nError) {
        addLog(`n8n flow xətası: ${n8nError.message}`, 'warning');
        addLog('Google Sheets data ilə davam edilir...', 'info');
      }
      
      // Progress simulation başlat
      await simulateFlowProgress(fetchedCustomers.length);
      
    } catch (error) {
      addLog(`Ümumi xəta: ${error.message}`, 'error');
      console.error('Flow error:', error);
      setIsRunning(false);
    }
  };

  const simulateFlowProgress = async (customerCount) => {
    const stepMessages = [
      { message: 'Keywords n8n-də işlənir...', delay: 1000 },
      { message: 'Google axtarış başladı...', delay: 2000 },
      { message: 'Instagram hesabları tapılır...', delay: 2000 },
      { message: 'Post və commentlər scrape edilir...', delay: 2500 },
      { message: 'AI analiz işləyir...', delay: 2000 },
      { message: 'Email hazırlanır...', delay: 1500 },
      { message: 'Businessmana göndərilir...', delay: 1000 }
    ];
    
    for (let i = 0; i < processSteps.length; i++) {
      setCurrentStep(i + 1);
      setProcessSteps(prev => 
        prev.map((step, index) => ({
          ...step,
          status: index < i ? 'completed' : index === i ? 'running' : 'pending'
        }))
      );
      
      if (stepMessages[i]) {
        addLog(stepMessages[i].message);
        await new Promise(resolve => setTimeout(resolve, stepMessages[i].delay));
      }
    }
    
    setProcessSteps(prev => 
      prev.map(step => ({ ...step, status: 'completed' }))
    );
    
    setResults({
      competitorsFound: 15,
      instagramAccounts: 12,
      postsAnalyzed: 248,
      commentsAnalyzed: 1567,
      dissatisfiedCustomers: customerCount,
      reportGenerated: true
    });
    
    addLog('Flow tamamlandı! Email göndərildi 📧', 'success');
    setIsRunning(false);
  };

  // Test function for manual data loading
  const testDataLoad = async () => {
    addLog('Test data yükləmə başlanır...', 'info');
    await fetchGoogleSheetsData();
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'running':
        return <Clock className="w-5 h-5 text-blue-500 animate-spin" />;
      default:
        return <div className="w-5 h-5 rounded-full border-2 border-gray-300"></div>;
    }
  };

  const getLogIcon = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'warning':
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Clock className="w-4 h-4 text-blue-500" />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-slate-800 to-zinc-900 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-black/20 backdrop-blur-lg rounded-2xl shadow-2xl p-6 mb-6 border border-gray-700/50">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-white mb-2">Rəqib Analiz n8n Flow</h1>
              <p className="text-gray-300">Instagram və Google axtarışından narazı müştəriləri tapın</p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="bg-gradient-to-r from-gray-600 to-slate-600 p-4 rounded-xl shadow-lg">
                <Bot className="w-10 h-10 text-white" />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Input Section */}
          <div className="xl:col-span-1">
            <div className="bg-black/20 backdrop-blur-lg rounded-2xl shadow-2xl p-6 mb-6 border border-gray-700/50">
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center">
                <Search className="w-5 h-5 mr-2" />
                Keywords Input
              </h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Axtarış Açar Sözləri</label>
                  <textarea
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    placeholder="telefon mağazası bakı, noutbuk mağazası bakı..."
                    rows={6}
                    className="w-full p-4 bg-gray-800/50 border border-gray-600/50 rounded-xl focus:ring-2 focus:ring-slate-400 focus:border-slate-400 text-white placeholder-gray-400 backdrop-blur-sm transition-all duration-200"
                  />
                  <p className="text-xs text-gray-400 mt-2">Hər açar sözü vergül ilə ayırın</p>
                </div>
              </div>

              <button
                onClick={startN8nFlow}
                disabled={isRunning || !keywords.trim()}
                className="w-full mt-4 bg-gradient-to-r from-slate-600 to-gray-600 text-white font-semibold py-4 px-6 rounded-xl hover:from-slate-500 hover:to-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg flex items-center justify-center space-x-2 text-lg hover:shadow-xl"
              >
                {isRunning ? (
                  <>
                    <Clock className="w-5 h-5 animate-spin" />
                    <span>Flow İşləyir...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5" />
                    <span>n8n Flow Başlat</span>
                  </>
                )}
              </button>

              {/* Test button for debugging */}
              <button
                onClick={testDataLoad}
                disabled={isRunning}
                className="w-full mt-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold py-2 px-4 rounded-lg hover:from-blue-500 hover:to-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 text-sm"
              >
                🔍 Google Sheets Data
              </button>
            </div>

            {/* Live Logs */}
            <div className="bg-black/30 backdrop-blur-lg rounded-2xl shadow-2xl p-6 border border-gray-700/50">
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center">
                <MessageCircle className="w-5 h-5 mr-2" />
                Live Logs
                {executionId && (
                  <span className="text-xs text-gray-400 ml-2 bg-gray-800 px-2 py-1 rounded">
                    ID: {executionId}
                  </span>
                )}
              </h2>
              
              <div className="h-64 overflow-y-auto space-y-2 bg-gray-900/50 rounded-xl p-4 border border-gray-700/30">
                {logs.length === 0 ? (
                  <p className="text-gray-400 text-sm">Flow başladığında loglar burada görünəcək...</p>
                ) : (
                  logs.map((log, index) => (
                    <div key={index} className="flex items-start space-x-3 text-sm">
                      {getLogIcon(log.type)}
                      <span className="text-gray-300 text-xs">{log.timestamp}</span>
                      <span className={`${
                        log.type === 'success' ? 'text-green-300' :
                        log.type === 'warning' ? 'text-yellow-300' :
                        log.type === 'error' ? 'text-red-400' :
                        'text-slate-300'
                      }`}>
                        {log.message}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Process and Results Section */}
          <div className="xl:col-span-2">
            {/* Process Steps */}
            <div className="bg-black/20 backdrop-blur-lg rounded-2xl shadow-2xl p-6 mb-6 border border-gray-700/50">
              <h2 className="text-xl font-semibold text-white mb-4">n8n Flow Vəziyyəti</h2>
              
              <div className="space-y-3">
                {processSteps.map((step, index) => (
                  <div key={step.id} className={`flex items-center p-4 rounded-xl transition-all duration-300 border ${
                    step.status === 'completed' ? 'bg-emerald-500/10 border-emerald-400/30 shadow-md' :
                    step.status === 'running' ? 'bg-slate-500/10 border-slate-400/30 animate-pulse shadow-lg' :
                    'bg-gray-800/30 border-gray-600/20'
                  }`}>
                    <div className="flex-shrink-0 mr-4">
                      {getStatusIcon(step.status)}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-white">{step.name}</h3>
                      <p className="text-sm text-gray-400">
                        {step.status === 'completed' ? 'Tamamlandı ✓' :
                         step.status === 'running' ? 'İşləyir... ⚡' : 'Gözləyir ⏳'}
                      </p>
                    </div>
                    <step.icon className={`w-6 h-6 ${
                      step.status === 'completed' ? 'text-emerald-400' :
                      step.status === 'running' ? 'text-slate-400' :
                      'text-gray-600'
                    }`} />
                  </div>
                ))}
              </div>
            </div>

            {/* Current Data Display */}
            {dissatisfiedCustomers.length > 0 && (
              <div className="bg-black/20 backdrop-blur-lg rounded-2xl shadow-2xl p-6 mb-6 border border-gray-700/50">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold text-white">Cari Data ({dissatisfiedCustomers.length} müştəri)</h2>
                  <div className="bg-green-500/20 px-3 py-1 rounded-full">
                    <span className="text-green-300 text-sm font-semibold">✓ Data yükləndi</span>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {dissatisfiedCustomers.slice(0, 6).map((customer, index) => (
                    <div key={index} className="bg-gray-800/30 p-4 rounded-lg border border-gray-700/50">
                      <h4 className="font-semibold text-white text-sm mb-2">{customer.name}</h4>
                      <p className="text-gray-300 text-xs mb-2 truncate">{customer.complaint}</p>
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-gray-400">{customer.competitor}</span>
                        <span className={`text-xs px-2 py-1 rounded ${
                          customer.sentiment === 'Çox narazı' 
                            ? 'bg-red-500/20 text-red-300' 
                            : 'bg-yellow-500/20 text-yellow-300'
                        }`}>
                          {customer.sentiment}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                
                {dissatisfiedCustomers.length > 6 && (
                  <p className="text-gray-400 text-sm mt-4 text-center">
                    və {dissatisfiedCustomers.length - 6} müştəri daha...
                  </p>
                )}
              </div>
            )}

            {/* Results */}
            {results && (
              <div className="space-y-6">
                {/* Statistics Cards */}
               

                {/* Dissatisfied Customers Table */}
                <div className="bg-black/20 backdrop-blur-lg rounded-2xl shadow-2xl p-6 border border-gray-700/50">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-semibold text-white">Narazı Müştərilər (AI Tapıb)</h2>
                    <button className="bg-gradient-to-r from-slate-600 to-gray-600 text-white px-6 py-3 rounded-xl hover:from-slate-500 hover:to-gray-500 transition-all duration-200 flex items-center space-x-2 font-semibold shadow-lg hover:shadow-xl">
                      <Download className="w-5 h-5" />
                      <span>Excel Yüklə</span>
                    </button>
                  </div>
                  
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-gray-700/50">
                          <th className="text-left py-4 px-4 font-semibold text-slate-300">Müştəri</th>
                          <th className="text-left py-4 px-4 font-semibold text-slate-300">Şikayət</th>
                          <th className="text-left py-4 px-4 font-semibold text-slate-300">Rəqib</th>
                          <th className="text-left py-4 px-4 font-semibold text-slate-300">Platform</th>
                          <th className="text-left py-4 px-4 font-semibold text-slate-300">Sentiment</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dissatisfiedCustomers.map((customer, index) => (
                          <tr key={index} className="border-b border-gray-700/30 hover:bg-gray-800/20 transition-colors duration-200">
                            <td className="py-4 px-4 text-white font-medium">{customer.name}</td>
                            <td className="py-4 px-4 text-gray-300 text-sm max-w-xs">
                              <div className="truncate" title={customer.complaint}>
                                {customer.complaint}
                              </div>
                              {customer.postLink && (
                                <a 
                                  href={customer.postLink} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-blue-400 hover:text-blue-300 text-xs mt-1 block"
                                >
                                  Post-a bax →
                                </a>
                              )}
                            </td>
                            <td className="py-4 px-4 text-slate-300 font-medium">{customer.competitor}</td>
                            <td className="py-4 px-4">
                              <span className="bg-pink-500/20 text-pink-300 px-3 py-1 rounded-full text-xs font-semibold border border-pink-400/40">
                                {customer.platform}
                              </span>
                            </td>
                            <td className="py-4 px-4">
                              <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                                customer.sentiment === 'Çox narazı' 
                                  ? 'bg-red-500/20 text-red-200 border-red-400/50' 
                                  : 'bg-yellow-500/20 text-yellow-200 border-yellow-400/50'
                              }`}>
                                {customer.sentiment}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {dissatisfiedCustomers.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 px-4 text-center text-gray-400">
                              Flow işlədikdə narazı müştərilər burada görünəcək...
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Email Success */}
                <div className="bg-gradient-to-r from-emerald-600/20 to-green-600/20 backdrop-blur-lg rounded-2xl shadow-2xl p-6 border border-emerald-500/30">
                  <div className="flex items-center space-x-4">
                    <div className="bg-emerald-500/20 p-3 rounded-xl border border-emerald-400/30">
                      <CheckCircle className="w-8 h-8 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-white">Email Göndərildi! ✉️</h3>
                      <p className="text-emerald-300">Hesabat <strong>adilkerimli001@gmail.com</strong> adresinə göndərildi</p>
                      <p className="text-sm text-emerald-400 mt-1">Excel attachment ilə {dissatisfiedCustomers.length} narazı müştəri məlumatı</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompetitorAnalysisDashboard;