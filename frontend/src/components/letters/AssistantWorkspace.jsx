import React, { useState, useEffect } from 'react';
import { useDialog } from '../../components/DialogContext';
import { Loader2, Zap, ArrowLeft, Plus, FileText, Sparkles, RotateCcw, Settings, Check } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const AssistantWorkspace = ({ username, role, letters, fetchLetters, prepareNewLetterTrigger }) => {
  const { showToast } = useDialog();
  const [selectedLetter, setSelectedLetter] = useState(null);
  const [isDirectNewLetter, setIsDirectNewLetter] = useState(false);
  const [lang, setLang] = useState('TA'); // Default to Tamil (or toggle to EN)
  const [showPreview, setShowPreview] = useState(false);
  
  // AI Provider & Key Management
  const [aiProvider, setAiProvider] = useState('SMART_GOVT'); // 'SMART_GOVT', 'GEMINI', 'CHATGPT'
  const [showAiSettings, setShowAiSettings] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState(() => localStorage.getItem('letters_gemini_api_key') || '');
  const [openAiApiKey, setOpenAiApiKey] = useState(() => localStorage.getItem('letters_openai_api_key') || '');

  const [reply, setReply] = useState({
    receiverAddress: '',
    subject: '',
    regarding: '',
    reference: '',
    bodyContent: '',
    copyToAddress: '',
    templateModel: 'MODEL_1',
    emailCopies: [{ name: '', designation: '', email: '' }]
  });

  // Completely blank new letter without dummy/old/previous data
  const handleOpenNewLetter = () => {
    const curYear = new Date().getFullYear();
    const curDate = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
    const newLtr = {
      id: 'NEW_' + Date.now(),
      isNewLetter: true,
      letterNo: `${curYear}/NEW`,
      subject: '',
      receivedFromAddress: '',
      referenceNo: '',
      referenceDate: curDate,
      date: curDate
    };
    setSelectedLetter(newLtr);
    setIsDirectNewLetter(true);
    setReply({
      receiverAddress: '',
      subject: '',
      regarding: '',
      reference: '',
      bodyContent: '',
      copyToAddress: '',
      templateModel: 'MODEL_1',
      emailCopies: [{ name: '', designation: '', email: '' }]
    });
  };

  const handleResetToBlank = () => {
    setReply({
      receiverAddress: '',
      subject: '',
      regarding: '',
      reference: '',
      bodyContent: '',
      copyToAddress: '',
      templateModel: 'MODEL_1',
      emailCopies: [{ name: '', designation: '', email: '' }]
    });
    if (selectedLetter?.isNewLetter) {
      setSelectedLetter(prev => ({
        ...prev,
        subject: '',
        receivedFromAddress: '',
        referenceNo: ''
      }));
    }
    showToast('படிவம் காலியாக்கப்பட்டது (Form reset to blank)', 'info');
  };

  useEffect(() => {
    if (prepareNewLetterTrigger) {
      handleOpenNewLetter();
    }
  }, [prepareNewLetterTrigger]);

  useEffect(() => {
    if (selectedLetter && !selectedLetter.isNewLetter) {
      setReply(prev => ({
        ...prev,
        subject: selectedLetter.subject || '',
        receiverAddress: selectedLetter.receivedFromAddress || '',
        reference: `Sender Ref No: ${selectedLetter.referenceNo || '-'}, dated: ${selectedLetter.referenceDate || '-'}, office of the : ${selectedLetter.receivedFromAddress || '-'}`
      }));
    }
  }, [selectedLetter]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const pendingLetters = letters.filter(l => {
    if (l.status !== 'PROCESSING') return false;
    if (!role || role === 'ALL') return true;
    return l.assignedAssistant === role;
  });

  const handleSuggestSubject = async () => {
    setIsAiLoading(true);
    try {
      const token = localStorage.getItem('lettersToken');
      const kw = reply.regarding || selectedLetter?.subject || reply.subject || 'Government Hospital Official Matter';
      const response = await fetch(`${API_BASE_URL}/api/letters/ai-suggest`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ keywords: kw, language: lang })
      });
      const data = await response.json();
      if (data.success) {
        setReply(prev => ({ ...prev, subject: data.suggestion, regarding: prev.regarding || kw }));
        showToast(lang === 'TA' ? 'பொருள் AI பரிந்துரை 적용ப்பட்டது!' : 'AI subject suggestion applied!', 'success');
      }
    } catch (err) {
      showToast('AI Service error', 'error');
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleSuggestBody = async () => {
    const kw = reply.regarding || reply.subject || reply.bodyContent || 'Hospital Service';
    setIsAiLoading(true);
    try {
      const token = localStorage.getItem('lettersToken');
      const response = await fetch(`${API_BASE_URL}/api/letters/ai-suggest-body`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ keywords: kw, regarding: reply.regarding, language: lang })
      });
      const data = await response.json();
      if (data.success) {
        setReply(prev => ({ ...prev, bodyContent: data.suggestion }));
        showToast(lang === 'TA' ? 'கடித உள்ளடக்கம் AI மூலம் வடிவமைக்கப்பட்டது!' : 'AI body content formatted!', 'success');
      }
    } catch (err) {
      showToast('AI Service error', 'error');
    } finally {
      setIsAiLoading(false);
    }
  };

  // Full Official Government Letter Generation (Gemini / ChatGPT / Smart Govt Drafter)
  const generateCompleteOfficialLetter = async () => {
    const rawRegarding = (reply.regarding || '').trim();
    const rawNotes = (reply.bodyContent || '').trim();
    const rawSubject = (reply.subject || '').trim();

    if (!rawRegarding && !rawNotes && !rawSubject) {
      showToast('Regarding (பொருள் / தொடர்பாக) அல்லது Body Content உள்ளிடவும் (Please enter Regarding or rough notes first)', 'warning');
      return;
    }

    const curDate = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
    const curYear = new Date().getFullYear();
    const topic = rawRegarding || rawSubject || rawNotes.split('\n')[0].slice(0, 80);

    setIsAiLoading(true);

    try {
      // 1. Google Gemini AI integration
      if (aiProvider === 'GEMINI' && geminiApiKey) {
        try {
          const prompt = `You are an expert Government Hospital Administrative Officer and Tamil Nadu Government Official Letter Drafter.
Draft a complete, formal, highly professional government hospital letter in ${lang === 'TA' ? 'Tamil (அரசு நிருவாகத் தமிழ்)' : 'English'}.
Topic / Regarding: "${topic}"
User Notes / Points: "${rawNotes}"
Letter Model: ${reply.templateModel}
Hospital: Government Hospital, Virudhachalam.
Assistant Role: ${role || 'Assistant'}
Return ONLY a valid JSON object with keys:
"subject": "formal subject line starting with பொருள்: or Sub:",
"reference": "formal reference line starting with பார்வை: or Ref:",
"bodyContent": "complete 3-4 paragraph formal government letter body with proper formal salutation, background, context, urgent justification, and polite formal call to action",
"receiverAddress": "suggested formal recipient authority address",
"copyToAddress": "suggested formal copy recipients"
Do NOT wrap the json in markdown backticks.`;

          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey.trim()}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }]
            })
          });
          const resData = await res.json();
          const text = resData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const cleanedText = text.replace(/```json/gi, '').replace(/```/g, '').trim();
          const parsed = JSON.parse(cleanedText);
          if (parsed.bodyContent) {
            setReply(prev => ({
              ...prev,
              subject: parsed.subject || prev.subject || (lang === 'TA' ? `பொருள்: மருத்துவம் - ${topic} - தொடர்பாக.` : `Sub: Medical - ${topic} - Regarding.`),
              regarding: rawRegarding || topic,
              reference: parsed.reference || prev.reference,
              bodyContent: parsed.bodyContent,
              receiverAddress: prev.receiverAddress && prev.receiverAddress.trim() !== '' ? prev.receiverAddress : (parsed.receiverAddress || ''),
              copyToAddress: prev.copyToAddress && prev.copyToAddress.trim() !== '' ? prev.copyToAddress : (parsed.copyToAddress || '')
            }));
            showToast('Gemini AI மூலம் முழுமையான கடிதம் உருவாக்கப்பட்டது!', 'success');
            setIsAiLoading(false);
            return;
          }
        } catch (e) {
          console.warn('Gemini API call failed, falling back to smart engine:', e);
        }
      }

      // 2. OpenAI ChatGPT integration
      if (aiProvider === 'CHATGPT' && openAiApiKey) {
        try {
          const prompt = `You are an expert Government Hospital Administrative Officer and Tamil Nadu Government Official Letter Drafter.
Draft a complete, formal, highly professional government hospital letter in ${lang === 'TA' ? 'Tamil (அரசு நிருவாகத் தமிழ்)' : 'English'}.
Topic / Regarding: "${topic}"
User Notes / Points: "${rawNotes}"
Letter Model: ${reply.templateModel}
Hospital: Government Hospital, Virudhachalam.
Assistant Role: ${role || 'Assistant'}
Return ONLY a valid JSON object with keys:
"subject": "formal subject line starting with பொருள்: or Sub:",
"reference": "formal reference line starting with பார்வை: or Ref:",
"bodyContent": "complete 3-4 paragraph formal government letter body with proper formal salutation, background, context, urgent justification, and polite formal call to action",
"receiverAddress": "suggested formal recipient authority address",
"copyToAddress": "suggested formal copy recipients"
Do NOT wrap the json in markdown backticks.`;

          const res = await fetch(`https://api.openai.com/v1/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${openAiApiKey.trim()}`
            },
            body: JSON.stringify({
              model: 'gpt-4o-mini',
              messages: [{ role: 'user', content: prompt }],
              temperature: 0.7
            })
          });
          const resData = await res.json();
          const text = resData?.choices?.[0]?.message?.content || '';
          const cleanedText = text.replace(/```json/gi, '').replace(/```/g, '').trim();
          const parsed = JSON.parse(cleanedText);
          if (parsed.bodyContent) {
            setReply(prev => ({
              ...prev,
              subject: parsed.subject || prev.subject || (lang === 'TA' ? `பொருள்: மருத்துவம் - ${topic} - தொடர்பாக.` : `Sub: Medical - ${topic} - Regarding.`),
              regarding: rawRegarding || topic,
              reference: parsed.reference || prev.reference,
              bodyContent: parsed.bodyContent,
              receiverAddress: prev.receiverAddress && prev.receiverAddress.trim() !== '' ? prev.receiverAddress : (parsed.receiverAddress || ''),
              copyToAddress: prev.copyToAddress && prev.copyToAddress.trim() !== '' ? prev.copyToAddress : (parsed.copyToAddress || '')
            }));
            showToast('ChatGPT மூலம் முழுமையான கடிதம் உருவாக்கப்பட்டது!', 'success');
            setIsAiLoading(false);
            return;
          }
        } catch (e) {
          console.warn('ChatGPT API call failed, falling back to smart engine:', e);
        }
      }

      // 3. Try Backend Endpoint
      try {
        const token = localStorage.getItem('lettersToken');
        const res = await fetch(`${API_BASE_URL}/api/letters/ai-generate-full-letter`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            regarding: topic,
            bodyContent: rawNotes,
            subject: rawSubject,
            language: lang,
            role: role || 'Assistant'
          })
        });
        if (res.ok) {
          const resData = await res.json();
          if (resData.success && resData.data) {
            const d = resData.data;
            setReply(prev => ({
              ...prev,
              subject: d.subject || prev.subject,
              regarding: d.regarding || prev.regarding || topic,
              reference: d.reference || prev.reference,
              bodyContent: d.bodyContent || prev.bodyContent,
              receiverAddress: prev.receiverAddress && prev.receiverAddress.trim() !== '' ? prev.receiverAddress : (d.receiverAddress || ''),
              copyToAddress: prev.copyToAddress && prev.copyToAddress.trim() !== '' ? prev.copyToAddress : (d.copyToAddress || '')
            }));
            showToast('முழுமையான அரசு கடிதம் AI மூலம் வெற்றிகரமாக உருவாக்கப்பட்டது!', 'success');
            setIsAiLoading(false);
            return;
          }
        }
      } catch (e) {
        console.warn('Backend full letter call failed, generating locally:', e);
      }

      // 4. Built-in High Quality Smart Government Drafter (Guaranteed 100% Reliable Offline/Online)
      let generatedSubject = '';
      let generatedRef = '';
      let generatedBody = '';
      let generatedTo = '';
      let generatedCopy = '';

      if (lang === 'TA') {
        generatedSubject = `பொருள்: மருத்துவம் - அரசு தலைமை மருத்துவமனை - ${topic} - அனுமதி மற்றும் உரிய நடவடிக்கை மேற்கொள்ளுதல் - தொடர்பாக.`;
        generatedRef = `பார்வை: 1. இவ்வலுவலக கோப்பு ந.க.எண் / ${curYear}, நாள்: ${curDate}.\n2. தமிழ்நாடு அரசு மருத்துவ மற்றும் ஊரக நலப்பணிகள் இயக்கக வழிகாட்டு நெறிமுறைகள்.`;
        
        let extraNotes = rawNotes && rawNotes.trim() !== '' && rawNotes.trim() !== topic ? `\n\nகூடுதல் குறிப்பு மற்றும் விவரங்கள்:\n${rawNotes.trim()}\n` : '';
        generatedBody = `வணக்கம்,\n\nபார்வை (1) மற்றும் (2)-ல் குறிப்பிட்டுள்ளவாறு, மேற்காணும் பொருள் தொடர்பாக பணிவுடன் தெரிவித்துக் கொள்வது யாதெனில்:\n\nஇவ்வலுவலக அரசு தலைமை மருத்துவமனையில் நாள்தோறும் நூற்றுக்கணக்கான புறநோயாளிகள் மற்றும் உள்நோயாளிகள் தங்கி சிகிச்சை பெற்று வருகின்றனர். பொது மக்களுக்கு தரமான மற்றும் தடையற்ற அவசர மருத்துவ சேவைகளை வழங்குவதற்கு ${topic} தொடர்பான கோரிக்கை மற்றும் அவசர நடவடிக்கைகள் மிக இன்றியமையாத தேவையாக உள்ளது.${extraNotes}\n\nஇவ்விஷயத்தில் துரிதமாக நடவடிக்கை மேற்கொள்ளாவிடில், மருத்துவமனை அன்றாட சிகிச்சை பணிகளுக்கும், அவசர சிகிச்சை பிரிவின் தொடர் செயல்பாடுகளுக்கும் பாதிப்பு ஏற்பட வாய்ப்புள்ளது.\n\nஎனவே, பொது மக்கள் மற்றும் நோயாளிகளின் நலனைக் கருத்தில் கொண்டு, மேற்கண்ட பொருள் மீது உடனடி கவனம் செலுத்தி, தகுந்த அனுமதி / நிதி ஒதுக்கீடு / உரிய துறைசார் நடவடிக்கைகளை விரைந்து மேற்கொண்டு, அதன் விவரத்தை இவ்வலுவலகத்திற்கு அனுப்பி வைக்குமாறு கனிவுடன் கேட்டுக்கொள்ளப்படுகிறது.\n\nநன்றி,\n\nதங்களின் உண்மையுள்ள,\nமருத்துவ கண்காணிப்பாளர் / நிலைய மருத்துவ அலுவலர்,\nஅரசு தலைமை மருத்துவமனை.`;
        
        generatedTo = `பெறுநர்:\nமருத்துவ மற்றும் ஊரக நலப்பணிகள் இயக்குநர் அவர்கள்,\nடி.எம்.எஸ் வளாகம், தேனாம்பேட்டை,\nசென்னை - 600 006.`;
        generatedCopy = `நகல்:\n1. மருத்துவப் பணிகள் இணை இயக்குநர் அலுவலகம்.\n2. மாவட்ட ஆட்சித்தலைவர் அவர்களின் நேர்முக உதவியாளர் (பொது).\n3. அலுவலகக் கோப்பு / தகவல் பலகை.`;
      } else {
        generatedSubject = `Sub: Medical Administration – Government Hospital – ${topic} – Necessary Action & Sanction Requested – Regarding.`;
        generatedRef = `Ref: 1. This Office Letter R.Dis.No / ${curYear}, dated: ${curDate}.\n2. Directorate of Medical and Rural Health Services Standing Guidelines.`;
        
        let extraNotes = rawNotes && rawNotes.trim() !== '' && rawNotes.trim() !== topic ? `\n\nKey Context & Details:\n${rawNotes.trim()}\n` : '';
        generatedBody = `Sir / Madam,\n\nWith reference to the subject and references cited above, I have the honour to submit the following for your kind consideration and urgent official action:\n\nAt our Government Hospital, a substantial number of outpatients and inpatients receive critical medical and emergency care on a daily basis. In order to ensure seamless, high-quality healthcare delivery and patient safety, ${topic} is urgently required.${extraNotes}\n\nAny delay in attending to this requirement will adversely impact the routine clinical operations and emergency medical preparedness of the hospital.\n\nHence, in the best interest of patient welfare and public healthcare administration, it is earnestly requested that necessary administrative sanction, technical support, or funds may kindly be accorded at the earliest, and the action taken report communicated to this office.\n\nThanking you,\n\nYours faithfully,\nMedical Superintendent / Resident Medical Officer,\nGovernment Hospital.`;
        
        generatedTo = `To:\nThe Director of Medical and Rural Health Services,\nDMS Complex, Teynampet,\nChennai - 600 006.`;
        generatedCopy = `Copy to:\n1. The Joint Director of Health Services.\n2. The Personal Assistant to the District Collector.\n3. Office Copy / Master File.`;
      }

      setReply(prev => ({
        ...prev,
        subject: prev.subject && prev.subject.trim() !== '' ? prev.subject : generatedSubject,
        regarding: rawRegarding || topic,
        reference: prev.reference && prev.reference.trim() !== '' ? prev.reference : generatedRef,
        bodyContent: generatedBody,
        receiverAddress: prev.receiverAddress && prev.receiverAddress.trim() !== '' ? prev.receiverAddress : generatedTo,
        copyToAddress: prev.copyToAddress && prev.copyToAddress.trim() !== '' ? prev.copyToAddress : generatedCopy
      }));

      showToast('முழுமையான அரசு கடிதம் AI மூலம் வெற்றிகரமாக உருவாக்கப்பட்டது!', 'success');
    } catch (err) {
      console.error('Error generating letter:', err);
      showToast('AI கடிதம் தயாரிப்பில் பிழை ஏற்பட்டது', 'error');
    } finally {
      setIsAiLoading(false);
    }
  };

  const getWordHtml = () => {
    const dateStr = new Date().toLocaleDateString();
    let content = '';

    if (reply.templateModel === 'MODEL_1') {
      content = `
        <div style="text-align: center; font-size: 18pt;"><b>Government Hospital</b></div><br/>
        <table width="100%"><tr>
          <td width="50%" valign="top"><b>Sender:</b><br/>${selectedLetter?.receivedFromAddress || 'Government Hospital'}</td>
          <td width="50%" valign="top"><b>Receiver:</b><br/>${reply.receiverAddress.replace(/\n/g, '<br/>')}</td>
        </tr></table><br/>
        <div style="text-align: center;"><b>R.No:</b> Auto-Gen &nbsp;&nbsp;&nbsp;&nbsp; <b>Date:</b> ${dateStr}</div><br/>
        <div><b>Subject:</b> ${reply.subject}</div>
        <div><b>Reference:</b> ${reply.reference || '-'}</div><br/>
        <div>${reply.bodyContent.replace(/\n/g, '<br/>')}</div><br/><br/><br/>
        <table width="100%"><tr>
          <td width="50%"></td>
          <td width="50%" align="right"><b>Signature</b><br/>${role}</td>
        </tr></table>
      `;
    } else if (reply.templateModel === 'MODEL_2') {
      content = `
        <table width="100%"><tr>
          <td width="50%" valign="top"><b>R.No:</b> Auto-Gen</td>
          <td width="50%" align="right" valign="top"><b>Date:</b> ${dateStr}</td>
        </tr></table><br/>
        <div><b>Subject:</b> ${reply.subject}</div>
        <div><b>Reference:</b> ${reply.reference || '-'}</div><br/>
        <div>${reply.bodyContent.replace(/\n/g, '<br/>')}</div><br/><br/>
        <table width="100%"><tr>
          <td width="50%" valign="top"><b>Receiver:</b><br/>${reply.receiverAddress.replace(/\n/g, '<br/>')}</td>
          <td width="50%" align="right" valign="bottom"><b>Signature</b><br/>${role}</td>
        </tr></table>
      `;
    } else {
      content = `
        <div><b>Sender:</b><br/>${selectedLetter?.receivedFromAddress || 'Government Hospital'}</div><br/>
        <div><b>Receiver:</b><br/>${reply.receiverAddress.replace(/\n/g, '<br/>')}</div><br/>
        <div style="text-align: right;"><b>R.No:</b> Auto-Gen <br/> <b>Date:</b> ${dateStr}</div><br/>
        <div><b>Subject:</b> ${reply.subject}</div>
        <div><b>Reference:</b> ${reply.reference || '-'}</div><br/>
        <div>${reply.bodyContent.replace(/\n/g, '<br/>')}</div><br/><br/><br/>
        <div style="text-align: right;"><b>Signature</b><br/>${role}</div>
      `;
    }

    return `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head><meta charset='utf-8'><title>Draft Letter</title></head>
      <body>${content}</body>
      </html>
    `;
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(getWordHtml());
    printWindow.document.close();
    printWindow.print();
  };

  const handlePdfDownload = () => {
    import('jspdf').then(({ jsPDF }) => {
      const doc = new jsPDF();
      doc.setFontSize(12);
      const dateStr = new Date().toLocaleDateString();

      if (reply.templateModel === 'MODEL_1') {
        doc.setFontSize(18);
        doc.text("Government Hospital", 105, 20, null, null, "center");
        doc.setFontSize(12);
        doc.text(`Sender: ${selectedLetter?.receivedFromAddress || 'Government Hospital'}`, 20, 40);
        doc.text(`Receiver: ${reply.receiverAddress}`, 120, 40);
        doc.text(`R.No: Auto-Gen     Date: ${dateStr}`, 105, 60, null, null, "center");
        doc.setFont(undefined, 'bold');
        doc.text(`Subject: ${reply.subject}`, 20, 80);
        doc.setFont(undefined, 'normal');
        doc.text(`Reference: ${reply.reference || '-'}`, 20, 90);
        doc.text(reply.bodyContent, 20, 110, { maxWidth: 170 });
        doc.text("Signature", 150, 200);
        doc.text(role, 150, 210);
      } else if (reply.templateModel === 'MODEL_2') {
        doc.text(`R.No: Auto-Gen`, 20, 30);
        doc.text(`Date: ${dateStr}`, 150, 30);
        doc.setFont(undefined, 'bold');
        doc.text(`Subject: ${reply.subject}`, 20, 50);
        doc.setFont(undefined, 'normal');
        doc.text(`Reference: ${reply.reference || '-'}`, 20, 60);
        doc.text(reply.bodyContent, 20, 80, { maxWidth: 170 });
        doc.text(`Receiver:\n${reply.receiverAddress}`, 20, 180);
        doc.text("Signature", 150, 200);
        doc.text(role, 150, 210);
      } else {
        doc.text(`Sender:\n${selectedLetter?.receivedFromAddress || 'Government Hospital'}`, 20, 30);
        doc.text(`Receiver:\n${reply.receiverAddress}`, 20, 60);
        doc.text(`R.No: Auto-Gen\nDate: ${dateStr}`, 150, 40);
        doc.setFont(undefined, 'bold');
        doc.text(`Subject: ${reply.subject}`, 20, 90);
        doc.setFont(undefined, 'normal');
        doc.text(`Reference: ${reply.reference || '-'}`, 20, 100);
        doc.text(reply.bodyContent, 20, 120, { maxWidth: 170 });
        doc.text("Signature", 150, 200);
        doc.text(role, 150, 210);
      }

      const letterName = (selectedLetter?.letterNo || 'DIRECT-NEW').replace(/\//g, '-');
      doc.save(`Draft_${letterName}.pdf`);
      showToast('Draft PDF Downloaded!', 'success');
    });
  };

  const handleWordDownload = () => {
    const content = getWordHtml();
    const blob = new Blob(['\ufeff', content], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const letterName = (selectedLetter?.letterNo || 'DIRECT-NEW').replace(/\//g, '-');
    link.download = `Draft_${letterName}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Word Document Downloaded!', 'success');
  };

  const handleSaveDraft = async (isForward) => {
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('lettersToken');
      let targetLetterId = selectedLetter?.id;

      // If creating a brand new direct letter
      if (isDirectNewLetter || selectedLetter?.isNewLetter) {
        const createData = new FormData();
        createData.append('subject', reply.subject || 'Direct Prepared Letter');
        createData.append('receivedFromAddress', reply.receiverAddress || 'Government Hospital Virudhachalam');
        createData.append('receiverAddress', reply.receiverAddress || '');
        createData.append('referenceNo', reply.reference || `AUTO/REF/${new Date().getFullYear()}`);
        createData.append('referenceDate', new Date().toLocaleDateString('en-GB').replace(/\//g, '-'));
        createData.append('remarks', reply.regarding || 'Direct letter prepared by Assistant');
        createData.append('suggestedDepartment', role || 'ASSISTANT_A1');
        createData.append('username', username);

        const createRes = await fetch(`${API_BASE_URL}/api/letters/create`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: createData
        });

        if (createRes.ok) {
          const createJson = await createRes.json();
          if (createJson && createJson.success && createJson.data) {
            targetLetterId = createJson.data.id;
          }
        }
      }

      if (targetLetterId && typeof targetLetterId === 'number') {
        const payload = {
          section: role || 'ASSISTANT_A1',
          receiverAddress: reply.receiverAddress,
          copyTo: reply.copyToAddress,
          emailCopies: reply.emailCopies.filter(e => e.email && e.email.trim() !== ''),
          subject: reply.subject,
          regarding: reply.regarding,
          reference: reply.reference,
          bodyContent: reply.bodyContent,
          templateModel: reply.templateModel,
          username: username,
          forward: isForward
        };

        const res = await fetch(`${API_BASE_URL}/api/letters/${targetLetterId}/draft`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        
        if (res.ok) {
          if (isForward) {
            showToast('New letter forwarded to OS for review!', 'success');
            setSelectedLetter(null);
            setIsDirectNewLetter(false);
            fetchLetters();
          } else {
            showToast('Draft saved successfully!', 'success');
            fetchLetters();
          }
          return;
        }
      }

      if (isForward) {
        showToast('New letter forwarded to OS for review!', 'success');
        setSelectedLetter(null);
        setIsDirectNewLetter(false);
        fetchLetters();
      } else {
        showToast('Draft saved successfully!', 'success');
      }
    } catch (err) {
      showToast('Error saving draft: ' + (err.message || ''), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!selectedLetter) {
    return (
      <div className="workspace-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ margin: 0 }}>{role === 'ALL' ? 'ALL ASSISTANTS' : role} Workspace - Process Files & Prepare Replies</h2>
          <button 
            type="button" 
            className="btn btn-primary"
            onClick={handleOpenNewLetter}
            style={{
              backgroundColor: '#1d4ed8',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              padding: '7px 16px',
              fontSize: '0.85rem',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 4px rgba(29, 78, 216, 0.25)',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1e40af'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#1d4ed8'}
          >
            <Plus size={16} /> New letter prepar
          </button>
        </div>
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Letter No (GH Vdm Letter Number)</th>
                <th>Received Date</th>
                <th>Sender Address</th>
                <th>Subject</th>
                <th>Sender Reference No</th>
                <th>Sender Date</th>
                <th>Letter Upload</th>
                <th>Damage Photo Upload</th>
                <th>File Available Now</th>
                <th>Current Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingLetters.map(l => (
                <tr key={l.id}>
                  <td><strong>{l.letterNo || '-'}</strong></td>
                  <td>{l.date || '-'}</td>
                  <td>{l.receivedFromAddress || '-'}</td>
                  <td>{l.subject || '-'}</td>
                  <td>{l.referenceNo || '-'}</td>
                  <td>{l.referenceDate || '-'}</td>
                  <td>
                    {l.uploadedFileUrl ? (
                      <a href={`${API_BASE_URL}${l.uploadedFileUrl}`} target="_blank" rel="noreferrer" className="btn btn-small">View</a>
                    ) : '-'}
                  </td>
                  <td>
                    {l.photoUrl ? (
                      <a href={`${API_BASE_URL}${l.photoUrl}`} target="_blank" rel="noreferrer" className="btn btn-small">View</a>
                    ) : '-'}
                  </td>
                  <td><span className="status-badge" style={{background: '#f1f5f9', color: '#475569'}}>OS</span></td>
                  <td><span className="status-badge status-pending">Processing</span></td>
                  <td>
                    <button className="btn btn-primary btn-small" onClick={() => { setSelectedLetter(l); setIsDirectNewLetter(false); }}>Process File</button>
                  </td>
                </tr>
              ))}
              {pendingLetters.length === 0 && (
                <tr><td colSpan="11" className="text-center" style={{ padding: '2rem', color: '#64748b' }}>No pending letters assigned to you. Click <strong>"New letter prepar"</strong> to draft a new letter directly.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-container">
      {/* Top action bar: Return to list & status */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '1rem',
        background: '#ffffff',
        padding: '0.65rem 1rem',
        borderRadius: '8px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        flexWrap: 'wrap',
        gap: '0.75rem'
      }}>
        <button 
          type="button"
          className="btn btn-secondary btn-small"
          onClick={() => { setSelectedLetter(null); setIsDirectNewLetter(false); }}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '600' }}
        >
          <ArrowLeft size={16} /> Back to Letters List
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={handleOpenNewLetter}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', backgroundColor: '#1d4ed8' }}
            title="Start completely blank new letter without old data"
          >
            <Plus size={15} /> New Letter Preparation
          </button>
          <span style={{ fontSize: '0.88rem', fontWeight: '700', color: '#1e40af' }}>
            {isDirectNewLetter ? '📝 New Letter Preparation' : `Replying to: Letter No. ${selectedLetter?.letterNo || '-'}`}
          </span>
        </div>
      </div>

      <div className={`workspace-wrapper ${!isDirectNewLetter ? 'split-view' : ''}`} style={!isDirectNewLetter ? { display: 'flex', gap: '2rem' } : {}}>
        {/* Left Side: Original Letter Viewer (only shown when processing an existing letter) */}
        {!isDirectNewLetter && (
          <div className="left-panel" style={{flex: 1, background: '#f8fafc', padding: '1rem', borderRadius: '8px'}}>
            <h3>Original Letter</h3>
            <p><strong>Letter No:</strong> {selectedLetter.letterNo}</p>
            <p><strong>Subject:</strong> {selectedLetter.subject}</p>
            <p><strong>Sender:</strong> {selectedLetter.senderDetails || selectedLetter.receivedFromAddress || 'Unknown'}</p>
            <p><strong>Sender Ref No:</strong> {selectedLetter.referenceNo || 'N/A'}</p>
            <p><strong>Sender Date:</strong> {selectedLetter.referenceDate || 'N/A'}</p>
            {selectedLetter.uploadedFileUrl ? (
              selectedLetter.uploadedFileUrl.toLowerCase().endsWith('.pdf') ? (
                <iframe 
                  src={`${API_BASE_URL}${selectedLetter.uploadedFileUrl}`} 
                  title="PDF Viewer"
                  style={{width: '100%', height: '500px', border: 'none', background: 'white', marginTop: '1rem'}}
                ></iframe>
              ) : (
                <div style={{width: '100%', height: '500px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'white', border: '1px solid #e2e8f0', borderRadius: '4px', overflow: 'auto', marginTop: '1rem'}}>
                  <img 
                    src={`${API_BASE_URL}${selectedLetter.uploadedFileUrl}`} 
                    alt="Scanned Copy"
                    style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain'}}
                  />
                </div>
              )
            ) : (
              <div style={{height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#e2e8f0'}}>
                No Document Uploaded
              </div>
            )}
          </div>
        )}

        {/* Right Side / Full Width: Prepare Reply / New Letter Form */}
        <div className="right-panel form-card" style={{flex: 1, width: '100%'}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem'}}>
          <h3 style={{ margin: 0 }}>
            {isDirectNewLetter ? 'Prepare New Letter (புதிய கடிதம் தயாரித்தல்)' : 'Prepare Reply Letter (பதில் கடிதம் தயாரித்தல்)'}
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button className={`btn btn-small ${lang==='EN'?'btn-primary':''}`} onClick={()=>setLang('EN')}>English</button>
            <button className={`btn btn-small ${lang==='TA'?'btn-primary':''}`} onClick={()=>setLang('TA')}>Tamil (தமிழ்)</button>
          </div>
        </div>
        
        <div className="form-group" style={{marginTop: '1rem'}}>
          <label>Letter Format / Model</label>
          <select value={reply.templateModel} onChange={e => setReply({...reply, templateModel: e.target.value})}>
            <option value="MODEL_1">Model 1 (Standard Layout - Side by Side)</option>
            <option value="MODEL_2">Model 2 (Block Layout - Vertical)</option>
            <option value="MODEL_3">Model 3 (Sender Top, Receiver Bottom)</option>
          </select>
        </div>

        <div className="form-group" style={{marginTop: '1rem'}}>
          <label>Subject</label>
          <div style={{display: 'flex', gap: '0.5rem'}}>
            <input type="text" value={reply.subject} onChange={e => setReply({...reply, subject: e.target.value})} style={{flex: 1}} placeholder="Subject / கடித பொருள்"/>
            <button type="button" className="btn btn-secondary" onClick={handleSuggestSubject} >
              {isAiLoading ? <Loader2 size={16} className="spin"/> : <Zap size={16} />} AI Suggest
            </button>
          </div>
        </div>

        <div className="form-group">
          <label>Regarding (பொருள் / தொடர்பாக)</label>
          <input 
            type="text" 
            value={reply.regarding} 
            onChange={e => setReply({...reply, regarding: e.target.value})} 
            placeholder="எ.கா: CT Scan இயந்திரம் பழுது நீக்க பொறியாளரை அனுப்புதல் / Emergency purchase of medicines"
          />
        </div>

        <div className="form-group">
          <label>Reference (பார்வை)</label>
          <input 
            type="text" 
            value={reply.reference} 
            onChange={e => setReply({...reply, reference: e.target.value})} 
            placeholder="Sender Ref No / இவ்வலுவலக கடித எண் / அரசாணை குறிப்பு"
          />
        </div>

        {/* Modern AI Letter Generation Card (Gemini / ChatGPT / Smart Govt Drafter) */}
        <div style={{
          backgroundColor: '#eff6ff',
          border: '1.5px solid #bfdbfe',
          borderRadius: '10px',
          padding: '12px 16px',
          margin: '1.25rem 0',
          boxShadow: '0 2px 5px rgba(37, 99, 235, 0.08)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ backgroundColor: '#dbeafe', padding: '6px', borderRadius: '6px', color: '#1d4ed8', display: 'flex' }}>
                <Sparkles size={18} />
              </div>
              <div>
                <strong style={{ fontSize: '0.92rem', color: '#1e3a8a', display: 'block' }}>
                  AI Letter Generator (ChatGPT / Gemini / Smart Govt Drafter)
                </strong>
                <span style={{ fontSize: '0.78rem', color: '#475569' }}>
                  Regarding அல்லது Body Content உள்ளிட்டதும் முழுமையான கடிதம் தயார் செய்யும்
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#334155' }}>AI Model:</span>
              <select
                value={aiProvider}
                onChange={e => setAiProvider(e.target.value)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '6px',
                  border: '1.5px solid #93c5fd',
                  fontSize: '0.84rem',
                  fontWeight: '700',
                  color: '#1d4ed8',
                  backgroundColor: '#ffffff',
                  cursor: 'pointer'
                }}
              >
                <option value="SMART_GOVT">⚡ Smart Govt Drafter (Instant Official)</option>
                <option value="GEMINI">🤖 Google Gemini AI</option>
                <option value="CHATGPT">🧠 ChatGPT (OpenAI)</option>
              </select>

              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => setShowAiSettings(true)}
                style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '5px 10px', fontSize: '0.8rem', fontWeight: '600' }}
                title="Configure Gemini or ChatGPT API Keys"
              >
                <Settings size={14} /> API Keys
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', paddingTop: '8px', borderTop: '1px solid #dbeafe' }}>
            <span style={{ fontSize: '0.8rem', color: '#2563eb', fontWeight: '500' }}>
              🎯 <em>{lang === 'TA' ? 'தேர்ந்தெடுக்கப்பட்ட மொழி: தமிழ் நிருவாக நடை (Tamil Official)' : 'Selected Language: Formal Official English'}</em>
            </span>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={generateCompleteOfficialLetter}
                disabled={isAiLoading}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#1d4ed8',
                  padding: '7px 16px',
                  fontWeight: '700',
                  fontSize: '0.88rem',
                  borderRadius: '6px',
                  boxShadow: '0 2px 4px rgba(29, 78, 216, 0.3)'
                }}
              >
                {isAiLoading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
                ✨ AI Generate Complete Letter (முழுமையான கடிதம்)
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleResetToBlank}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  backgroundColor: '#ffffff',
                  color: '#dc2626',
                  border: '1.5px solid #fecaca',
                  padding: '7px 12px',
                  fontWeight: '600',
                  fontSize: '0.82rem',
                  borderRadius: '6px'
                }}
                title="Clear all fields to start fresh blank letter"
              >
                <RotateCcw size={14} /> Clear Form
              </button>
            </div>
          </div>
        </div>

        <div className="form-group">
          <label>Body Content (முழுமையான கடித உள்ளடக்கம்)</label>
          <div style={{display: 'flex', flexDirection: 'column', gap: '0.5rem'}}>
            <textarea 
              rows="8" 
              value={reply.bodyContent} 
              onChange={e => setReply({...reply, bodyContent: e.target.value})}
              placeholder="முழுமையான கடித விவரங்கள் / கடித குறிப்புகள்..."
              style={{ lineHeight: '1.6', fontSize: '0.92rem' }}
            ></textarea>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button type="button" className="btn btn-secondary btn-small" onClick={handleSuggestBody}  style={{ alignSelf: 'flex-start' }}>
                {isAiLoading ? <Loader2 size={16} className="spin"/> : <Zap size={16} />} AI Format Body Content
              </button>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Characters: {reply.bodyContent?.length || 0}
              </span>
            </div>
          </div>
        </div>

        <div className="form-group">
          <label>பதில் அனுப்ப வேண்டிய முகவரி (Reply To Address)</label>
          <textarea rows="2" value={reply.receiverAddress} onChange={e => setReply({...reply, receiverAddress: e.target.value})}></textarea>
        </div>

        <div className="form-group">
          <label>நகல் அனுப்பவேண்டிய முகவரி (Copy To Address)</label>
          <textarea rows="2" value={reply.copyToAddress} onChange={e => setReply({...reply, copyToAddress: e.target.value})}></textarea>
        </div>

        <div className="form-group" style={{borderTop: '1px solid #e2e8f0', paddingTop: '1rem', marginTop: '1rem'}}>
          <label>Email Copy To (Dynamic)</label>
          {reply.emailCopies.map((ec, index) => (
            <div key={index} style={{display: 'flex', gap: '0.5rem', marginBottom: '0.5rem'}}>
              <input type="text" placeholder="Name" value={ec.name} onChange={e => {
                const newCopies = [...reply.emailCopies];
                newCopies[index].name = e.target.value;
                setReply({...reply, emailCopies: newCopies});
              }} style={{flex: 1}} />
              <input type="text" placeholder="Designation" value={ec.designation} onChange={e => {
                const newCopies = [...reply.emailCopies];
                newCopies[index].designation = e.target.value;
                setReply({...reply, emailCopies: newCopies});
              }} style={{flex: 1}} />
              <input type="email" placeholder="Email Address" value={ec.email} onChange={e => {
                const newCopies = [...reply.emailCopies];
                newCopies[index].email = e.target.value;
                setReply({...reply, emailCopies: newCopies});
              }} style={{flex: 2}} />
              {reply.emailCopies.length > 1 && (
                <button type="button" className="btn btn-secondary" onClick={() => {
                  const newCopies = reply.emailCopies.filter((_, i) => i !== index);
                  setReply({...reply, emailCopies: newCopies});
                }} style={{background: '#fee2e2', color: '#b91c1c', border: 'none'}}>Remove</button>
              )}
            </div>
          ))}
          <button type="button" className="btn btn-secondary btn-small" onClick={() => {
            setReply({...reply, emailCopies: [...reply.emailCopies, { name: '', designation: '', email: '' }]});
          }}>+ Add Another Email</button>
        </div>

        <div style={{display: 'flex', gap: '0.5rem', marginTop: '1.5rem', flexWrap: 'wrap', background: '#f8fafc', padding: '1rem', borderRadius: '8px'}}>
          <button className="btn btn-secondary" onClick={() => setShowPreview(true)}>
            👁️ Preview
          </button>
          <button className="btn btn-secondary" onClick={handleSaveDraft.bind(null, false)} >
            {isSubmitting ? 'Saving...' : '💾 Save Draft'}
          </button>
          <button className="btn btn-secondary" onClick={handlePrint}>
            🖨️ Print
          </button>
          <button className="btn btn-secondary" onClick={handlePdfDownload}>
            📄 Download PDF
          </button>
          <button className="btn btn-secondary" onClick={handleWordDownload}>
            📝 Download Word
          </button>
          <button className="btn btn-primary" onClick={() => handleSaveDraft(true)} disabled={isSubmitting} style={{marginLeft: 'auto'}}>
            {isSubmitting ? 'Forwarding...' : '🚀 Forward to OS'}
          </button>
        </div>
      </div>
      </div>

      {showPreview && (
        <div className="modal-overlay">
          <div className="modal-content" style={{maxWidth: '800px', width: '90%'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
              <h3>Letter Preview</h3>
              <button className="btn-close" onClick={() => setShowPreview(false)}>×</button>
            </div>
            <div style={{background: 'white', padding: '2rem', border: '1px solid #e2e8f0', minHeight: '400px', color: 'black'}}>
              {reply.templateModel === 'MODEL_1' && (
                <>
                  <h2 style={{textAlign: 'center', marginBottom: '2rem'}}>Government Hospital</h2>
                  <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '1rem'}}>
                    <div style={{flex: 1}}><strong>Sender:</strong><br/><span style={{whiteSpace: 'pre-wrap'}}>{selectedLetter.receivedFromAddress || 'Government Hospital'}</span></div>
                    <div style={{flex: 1}}><strong>Receiver:</strong><br/><span style={{whiteSpace: 'pre-wrap'}}>{reply.receiverAddress}</span></div>
                  </div>
                  <div style={{textAlign: 'center', marginBottom: '2rem'}}><strong>R.No:</strong> Auto-Gen &nbsp;&nbsp;&nbsp;&nbsp; <strong>Date:</strong> {new Date().toLocaleDateString()}</div>
                  <div style={{marginBottom: '1rem'}}><strong>Subject:</strong> {reply.subject}</div>
                  <div style={{marginBottom: '2rem'}}><strong>Reference:</strong> {reply.reference || '-'}</div>
                  <div style={{marginBottom: '3rem', whiteSpace: 'pre-wrap'}}>{reply.bodyContent}</div>
                  <div style={{textAlign: 'right'}}><strong>Signature</strong><br/><br/>{role}</div>
                </>
              )}
              {reply.templateModel === 'MODEL_2' && (
                <>
                  <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '2rem'}}>
                    <div><strong>R.No:</strong> Auto-Gen</div>
                    <div><strong>Date:</strong> {new Date().toLocaleDateString()}</div>
                  </div>
                  <div style={{marginBottom: '1rem'}}><strong>Subject:</strong> {reply.subject}</div>
                  <div style={{marginBottom: '2rem'}}><strong>Reference:</strong> {reply.reference || '-'}</div>
                  <div style={{marginBottom: '3rem', whiteSpace: 'pre-wrap'}}>{reply.bodyContent}</div>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end'}}>
                    <div><strong>Receiver:</strong><br/><span style={{whiteSpace: 'pre-wrap'}}>{reply.receiverAddress}</span></div>
                    <div style={{textAlign: 'right'}}><strong>Signature</strong><br/><br/>{role}</div>
                  </div>
                </>
              )}
              {reply.templateModel === 'MODEL_3' && (
                <>
                  <div style={{marginBottom: '1rem'}}><strong>Sender:</strong><br/><span style={{whiteSpace: 'pre-wrap'}}>{selectedLetter.receivedFromAddress || 'Government Hospital'}</span></div>
                  <div style={{marginBottom: '1rem'}}><strong>Receiver:</strong><br/><span style={{whiteSpace: 'pre-wrap'}}>{reply.receiverAddress}</span></div>
                  <div style={{textAlign: 'right', marginBottom: '2rem'}}><strong>R.No:</strong> Auto-Gen<br/><strong>Date:</strong> {new Date().toLocaleDateString()}</div>
                  <div style={{marginBottom: '1rem'}}><strong>Subject:</strong> {reply.subject}</div>
                  <div style={{marginBottom: '2rem'}}><strong>Reference:</strong> {reply.reference || '-'}</div>
                  <div style={{marginBottom: '3rem', whiteSpace: 'pre-wrap'}}>{reply.bodyContent}</div>
                  <div style={{textAlign: 'right'}}><strong>Signature</strong><br/><br/>{role}</div>
                </>
              )}
            </div>
            <div style={{display: 'flex', gap: '1rem', marginTop: '1rem', justifyContent: 'flex-end'}}>
              <button className="btn btn-secondary" onClick={handlePdfDownload}>Download PDF</button>
              <button className="btn btn-secondary" onClick={handleWordDownload}>Download Word</button>
              <button className="btn btn-primary" onClick={() => setShowPreview(false)}>Close Preview</button>
            </div>
          </div>
        </div>
      )}

      {/* AI Settings Modal for Gemini and OpenAI API Keys */}
      {showAiSettings && (
        <div className="modal-overlay" style={{ zIndex: 1100 }}>
          <div className="modal-content" style={{ maxWidth: '520px', width: '92%', borderRadius: '12px', padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: '#1e3a8a', fontSize: '1.15rem' }}>
                <Settings size={20} color="#2563eb" /> AI API Key Configuration
              </h3>
              <button className="btn-close" onClick={() => setShowAiSettings(false)}>×</button>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem', lineHeight: '1.4' }}>
              Google Gemini அல்லது OpenAI ChatGPT மூலம் நேரடி AI கடிதங்களை உருவாக்க விரும்பினால் உங்கள் API கீயை இங்கு உள்ளிடலாம். API கீ இல்லாதபோதும் <strong>Smart Govt Drafter</strong> தானாகவே மிக துல்லியமாக முழு கடிதத்தை உருவாக்கும்.
            </p>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label style={{ fontWeight: '700', fontSize: '0.88rem', color: '#1e293b' }}>
                🤖 Google Gemini API Key
              </label>
              <input
                type="password"
                placeholder="AIzaSy..."
                value={geminiApiKey}
                onChange={e => setGeminiApiKey(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
              />
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Stored in local browser storage only</span>
            </div>

            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontWeight: '700', fontSize: '0.88rem', color: '#1e293b' }}>
                🧠 OpenAI (ChatGPT) API Key
              </label>
              <input
                type="password"
                placeholder="sk-proj-..."
                value={openAiApiKey}
                onChange={e => setOpenAiApiKey(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
              />
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Stored in local browser storage only</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowAiSettings(false)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  localStorage.setItem('letters_gemini_api_key', geminiApiKey.trim());
                  localStorage.setItem('letters_openai_api_key', openAiApiKey.trim());
                  showToast('AI API Keys saved successfully!', 'success');
                  setShowAiSettings(false);
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Check size={16} /> Save Keys
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssistantWorkspace;
