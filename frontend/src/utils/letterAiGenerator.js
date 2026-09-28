/**
 * Government Hospital Letter AI Generator & High-Fidelity Print Engine
 * Specializes in Tamil Nadu Government Official Letters:
 * - Quotation Calling Letters (விலைப் புள்ளி கோரல் கடிதம்)
 * - Equipment Purchase & Procurement (உபகரண கொள்முதல்)
 * - Equipment Repair & Service (பழுது நீக்கம் / சேவை கோருதல்)
 * - Administrative & Budget Sanction (நிருவாக / நிதி அனுமதி)
 * - General Administrative Letters (பொது நிருவாகக் கடிதம்)
 */

/**
 * Format address lines with proper punctuation and standard postal styling
 */
function cleanVendorAddress(rawText, defaultCity = '', isTamil = false) {
  if (!rawText) return '';
  let txt = rawText
    .replace(/^[\s,;.-]+|[\s,;.-]+$/g, '')
    .replace(/^(to|adress to|address to|send to|பெறுநர்:?|முகவரி:?)\s*/gi, '')
    .trim();

  if (!txt) return '';

  // Extract PIN or city hints
  let pinMatch = txt.match(/(?:chennai|trichy|vridhachalam|cuddalore|madurai|salem|coimbatore)?\s*[-–]?\s*(\d{1,6})/i);
  let pinFormatted = '';
  if (pinMatch && pinMatch[1]) {
    let pinNum = pinMatch[1].trim();
    if (pinNum.length <= 2) {
      // e.g. "trichy 02" -> "Trichy - 620 002", "chennai-30" -> "Chennai - 600 030"
      if (txt.toLowerCase().includes('trichy')) pinFormatted = `Trichy - 620 0${pinNum.padStart(2, '0')}`;
      else if (txt.toLowerCase().includes('chennai')) pinFormatted = `Chennai - 600 0${pinNum.padStart(2, '0')}`;
      else if (txt.toLowerCase().includes('cuddalore')) pinFormatted = `Cuddalore - 607 0${pinNum.padStart(2, '0')}`;
      else pinFormatted = `${defaultCity} - ${pinNum}`;
    }
  }

  // Proper Title casing for English
  const titleCase = (s) => s.split(' ').map(w => w ? (w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()) : '').join(' ');

  // Split comma or road parts
  const parts = txt.split(/[,;]/).map(p => p.trim()).filter(Boolean);
  if (parts.length === 0) return txt;

  const agencyName = parts[0];
  const roadOrLocality = parts.length > 1 ? parts.slice(1).join(', ') : '';

  if (isTamil) {
    let lines = [`திருவாளர்கள் ${agencyName},`];
    if (roadOrLocality) lines.push(`${roadOrLocality}.`);
    if (pinFormatted) lines.push(pinFormatted + '.');
    return lines.join('\n');
  } else {
    let formattedAgency = titleCase(agencyName);
    if (!formattedAgency.toLowerCase().startsWith('m/s')) {
      formattedAgency = `M/s. ${formattedAgency}`;
    }
    let lines = [`${formattedAgency},`];
    if (roadOrLocality) {
      // Fix road typos like "rod" -> "Road"
      let fixedLocality = titleCase(roadOrLocality)
        .replace(/\bRod\b/gi, 'Road')
        .replace(/\bHosp\b/gi, 'Hospital');
      lines.push(`${fixedLocality}.`);
    }
    if (pinFormatted && !lines[lines.length - 1].includes(pinFormatted)) {
      lines.push(pinFormatted + '.');
    }
    return lines.join('\n');
  }
}

/**
 * Parse input to identify letter intent, equipment name, and recipient vendor addresses
 */
export function parseOfficialLetterIntent(rawInput, lang = 'TA') {
  const isTamil = lang === 'TA';
  const text = (rawInput || '').trim();
  const lower = text.toLowerCase();

  const curDate = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
  const curYear = new Date().getFullYear();
  // Submission deadline: exactly 10 days from today
  const deadlineDateObj = new Date();
  deadlineDateObj.setDate(deadlineDateObj.getDate() + 10);
  const deadlineDate = deadlineDateObj.toLocaleDateString('en-GB').replace(/\//g, '-');

  // 1. Detect Intent
  const isQuotation = /\b(quotation|qutation|quote|purchase|buy|buying|procure|enquiry|agency|விலைப்புள்ளி|கொள்முதல்|விலை கோரல்|விலை விபரம்|உபகரணம் வாங்க)\b/i.test(lower);
  const isRepair = /\b(repair|service|breakdown|not working|fault|amc|camc|பழுது|சீரமைக்க|வேலை செய்யவில்லை|பழுதுநீக்க|பராமரிப்பு)\b/i.test(lower);
  const isSanction = /\b(fund|budget|sanction|approval|grant|நிதி|ஒதுக்கீடு|அனுமதி|நிதியுதவி)\b/i.test(lower);

  // 2. Extract Equipment / Item
  let itemNameEn = 'Medical Equipment';
  let itemNameTa = 'மருத்துவ உபகரணங்கள்';

  if (/\b(ecg|e\.c\.g)\b/i.test(lower)) {
    itemNameEn = 'New 12-Channel Diagnostic ECG Machine';
    itemNameTa = 'புதிய 12-சேனல் இ.சி.ஜி (ECG) கருவி';
  } else if (/\b(ct scan|ct-scan)\b/i.test(lower)) {
    itemNameEn = 'Computed Tomography (CT) Scan System';
    itemNameTa = 'சி.டி ஸ்கேன் (CT Scan) இயந்திரம்';
  } else if (/\b(x-ray|xray)\b/i.test(lower)) {
    itemNameEn = 'Digital X-Ray Machine';
    itemNameTa = 'டிஜிட்டல் எக்ஸ்-ரே (Digital X-Ray) இயந்திரம்';
  } else if (/\b(ultrasound|sonogram|usg)\b/i.test(lower)) {
    itemNameEn = 'Ultrasound Diagnostic Scanner';
    itemNameTa = 'அல்ட்ராசவுண்ட் ஸ்கேனர் கருவி';
  } else if (/\b(monitor|multipara)\b/i.test(lower)) {
    itemNameEn = 'Multipara High-Dependency Patient Monitor';
    itemNameTa = 'மல்டிபாரா நோயாளி கண்காணிப்புக் கருவி (Patient Monitor)';
  } else if (/\b(suction)\b/i.test(lower)) {
    itemNameEn = 'Electrical High-Vacuum Suction Apparatus';
    itemNameTa = 'மின்சார சக்ஷன் கருவி (Suction Apparatus)';
  } else if (/\b(ventilator)\b/i.test(lower)) {
    itemNameEn = 'ICU Mechanical Ventilator';
    itemNameTa = 'தீவிர சிகிச்சைப் பிரிவு வென்டிலேட்டர் கருவி';
  }

  // 3. Extract Vendor Addresses
  let receiverAddress = '';
  let copyToAddress = '';

  // Look for addresses segmented by "next", "then", "அடுத்து", "மற்றும்", or ";"
  let addressSegmentMatch = text.match(/(?:adress to|address to|to:|பெறுநர்:?|முகவரி:?)([\s\S]+)/i);
  let rawAddressString = addressSegmentMatch ? addressSegmentMatch[1] : '';

  if (rawAddressString) {
    // Split by delimiters
    const agencyTokens = rawAddressString.split(/\b(?:next|then|அடுத்து|மற்றும்|copy to|நகல்)\b|[;]/i);
    const cleanedAgencies = agencyTokens
      .map(t => cleanVendorAddress(t, 'Virudhachalam', isTamil))
      .filter(t => t.length > 5);

    if (cleanedAgencies.length > 0) {
      receiverAddress = cleanedAgencies[0];
      if (cleanedAgencies.length > 1) {
        let copyList = cleanedAgencies.slice(1).map((a, idx) => `${idx + 1}. ${a.replace(/\n/g, ', ')}`);
        if (isTamil) {
          copyList.push(`${copyList.length + 1}. இவ்வலுவலகத் தகவல் பலகை (Hospital Notice Board).`);
          copyList.push(`${copyList.length + 1}. அலுவலகக் கோப்பு (Office Copy / Spare).`);
        } else {
          copyList.push(`${copyList.length + 1}. Hospital Notice Board, Government Hospital, Virudhachalam.`);
          copyList.push(`${copyList.length + 1}. Office File / Spare Copy.`);
        }
        copyToAddress = copyList.join('\n');
      }
    }
  }

  // Fallback default addresses if none extracted
  if (!receiverAddress) {
    if (isQuotation) {
      if (isTamil) {
        receiverAddress = `பெறுநர்:\nஅங்கீகரிக்கப்பட்ட பதிவுபெற்ற மருத்துவ உபகரண விநியோகஸ்தர்கள்,\nதமிழ்நாடு.`;
        copyToAddress = `நகல்:\n1. இவ்வலுவலகத் தகவல் பலகை, அரசு தலைமை மருத்துவமனை, விருத்தாசலம்.\n2. மருத்துவப் பணிகள் இணை இயக்குநர் அலுவலகம், கடலூர்.\n3. அலுவலகக் கோப்பு.`;
      } else {
        receiverAddress = `To:\nAuthorized Medical Equipment Dealers / Suppliers,\nTamil Nadu.`;
        copyToAddress = `Copy to:\n1. Hospital Notice Board, Government Hospital, Virudhachalam.\n2. The Joint Director of Health Services, Cuddalore.\n3. Office File / Spare Copy.`;
      }
    } else {
      if (isTamil) {
        receiverAddress = `பெறுநர்:\nமருத்துவ மற்றும் ஊரக நலப்பணிகள் இயக்குநர் அவர்கள்,\nடி.எம்.எஸ் வளாகம், தேனாம்பேட்டை,\nசென்னை - 600 006.`;
        copyToAddress = `நகல்:\n1. மருத்துவப் பணிகள் இணை இயக்குநர் அலுவலகம், கடலூர்.\n2. மாவட்ட ஆட்சித்தலைவர் அவர்களின் நேர்முக உதவியாளர் (பொது).\n3. அலுவலகக் கோப்பு.`;
      } else {
        receiverAddress = `To:\nThe Director of Medical and Rural Health Services,\nDMS Complex, Teynampet,\nChennai - 600 006.`;
        copyToAddress = `Copy to:\n1. The Joint Director of Health Services, Cuddalore.\n2. The Personal Assistant to the District Collector.\n3. Office Copy / Master File.`;
      }
    }
  }

  // 4. Construct Letter Components based on Intent
  let subject = '';
  let reference = '';
  let bodyContent = '';

  if (isQuotation) {
    // ---- QUOTATION CALLING LETTER ----
    if (isTamil) {
      subject = `பொருள்: மருத்துவக் கருவிகள் - அரசு தலைமை மருத்துவமனை, விருத்தாசலம் - ${itemNameTa} கொள்முதல் செய்தல் - முத்திரையிட்ட விலைப் புள்ளிகள் (Sealed Quotations) கோருதல் - தொடர்பாக.`;
      reference = `பார்வை: 1. இவ்வலுவலக அவசர சிகிச்சை பிரிவு மருத்துவத் தேவைக் குறிப்பு, நாள்: ${curDate}.\n2. தமிழ்நாடு அரசு மக்கள் நல்வாழ்வு மற்றும் குடும்ப நலத்துறை கொள்முதல் வழிகாட்டு நெறிமுறைகள்.`;

      bodyContent = `அன்புடையீர்,

பார்வை (1) மற்றும் (2)-ல் குறிப்பிடப்பட்டுள்ளவாறு, விருத்தாசலம் அரசு தலைமை மருத்துவமனை அவசர சிகிச்சைப் பிரிவிற்கு வரும் பொது மக்கள் மற்றும் ஏழை எளிய உள்/வெளி நோயாளிகளுக்கு தடையற்ற, உயர்தர அவசர சிகிச்சை அளிக்கும் பொருட்டு, ${itemNameTa} ஒன்று புதிதாகக் கொள்முதல் செய்ய உத்தேசிக்கப்பட்டுள்ளது.

எனவே, தகுதிவாய்ந்த அங்கீகரிக்கப்பட்ட மருத்துவ உபகரண உற்பத்தி நிறுவனங்கள் மற்றும் பதிவுபெற்ற விநியோகஸ்தர்களிடமிருந்து முத்திரையிட்ட விலைப் புள்ளிகள் (Sealed Quotations) கீழ்க்காணும் நிபந்தனைகளுடன் வரவேற்கப்படுகின்றன:

1. கருவியின் விவரக்குறிப்புகள் (Technical Specifications):
   அ) நவீன தரச்சான்றிதழ் பெற்ற புதிய 12-சேனல் இ.சி.ஜி கருவி (All Standard Patient Leads, Patient Cables & Power Cord உடன்).
   ஆ) மின்தடை ஏற்பட்டாலும் தொடர்ந்து செயல்படக்கூடிய இன்-பில்ட் ரீசார்ஜபிள் பேட்டரி பேக்கப் (In-built Battery Backup).
   இ) குறைந்தபட்சம் 2 முதல் 3 ஆண்டுகள் வரை முழுமையான ஆன்-சைட் உத்தரவாதம் (Comprehensive On-site Warranty).
   ஈ) மருத்துவமனைக்கு உபகரணத்தை கொண்டுவந்து பொருத்தி (Installation), மருத்துவர்கள் மற்றும் செவிலியர்களுக்கு உரிய செயல்முறை விளக்கம் (Demonstration & Training) இலவசமாக அளிக்கப்பட வேண்டும்.

2. விலைப் புள்ளி சமர்ப்பிப்பதற்கான விதிமுறைகள் (Terms & Conditions):
   அ) விலைப் புள்ளிகள் அடங்கிய கவரின் மீது "அரசு தலைமை மருத்துவமனை, விருத்தாசலம் - ${itemNameTa} வழங்குவதற்கான விலைப் புள்ளி" என்று தெளிவாகக் குறிப்பிடப்பட வேண்டும்.
   ஆ) கவரின் மேல் முகவரி: "மருத்துவ கண்காணிப்பாளர், அரசு தலைமை மருத்துவமனை, விருத்தாசலம் - 606 001, கடலூர் மாவட்டம்" என இருத்தல் வேண்டும்.
   இ) விலைப் புள்ளியில் ஜி.எஸ்.டி (GST) வரி, போக்குவரத்து செலவு (Freight), ஏற்றுதல்/இறக்குதல் மற்றும் மருத்துவமனையில் நிறுவுதல் கட்டணங்கள் அனைத்தும் உள்ளடக்கிய மொத்த விலையாகக் குறிப்பிடப்பட வேண்டும்.
   ஈ) முத்திரையிட்ட விலைப் புள்ளிகள் இவ்வலுவலகத்திற்கு ${deadlineDate} அன்று மாலை 5.00 மணிக்குள் வந்து சேருமாறு நேரிலோ அல்லது பதிவுத் தபாலிலோ அனுப்பி வைக்கப்பட வேண்டும்.
   உ) குறிப்பிட்ட காலக்கெடுவுக்குப் பின்னர் பெறப்படும் விலைப் புள்ளிகள் எக்காரணம் கொண்டும் பரிசீலிக்கப்பட மாட்டாது.
   ஊ) எவ்வித காரணமும் தெரிவிக்காமல் எத்தரப்பு விலைப் புள்ளியையும் ஏற்கவோ அல்லது நிராகரிக்கவோ நிருவாகத்திற்கு முழு அதிகாரம் உண்டு.

நன்றி,

தங்களின் உண்மையுள்ள,

மருத்துவ கண்காணிப்பாளர்,
அரசு தலைமை மருத்துவமனை, விருத்தாசலம்.`;
    } else {
      subject = `Sub: Medical Equipment – Government Hospital, Virudhachalam – Supply and Installation of ${itemNameEn} – Sealed Quotations Called for – Regarding.`;
      reference = `Ref: 1. Hospital Technical Assessment & Emergency Care Requirement Note, Dated: ${curDate}.\n2. Procurement Standing Guidelines of Health & Family Welfare Department, Govt. of Tamil Nadu.`;

      bodyContent = `Sirs,

With reference to the cited subject above, competitive sealed quotations are invited from reputed, registered medical equipment manufacturers, authorized distributors, and genuine dealers for the supply and on-site installation of a ${itemNameEn} to Government Hospital, Virudhachalam, subject to the technical specifications and conditions outlined below:

A. Technical Specifications & Scope of Work:
1. Item: ${itemNameEn} (Factory-fresh unit with standard 12-lead patient cables, limb clamps, chest electrodes, power adapter, and ground wire).
2. Battery Support: High-capacity rechargeable lithium-ion battery ensuring continuous emergency operation during power outages.
3. Warranty: Minimum 2 to 3 years comprehensive on-site warranty including all replacement parts, probes, and bi-monthly routine inspection.
4. Scope: Quotation must cover complete supply, transit insurance, freight delivery, on-site installation, and comprehensive operational demonstration to duty medical officers and nursing staff.

B. Terms and Commercial Conditions:
1. Envelope Superscription: The sealed cover must be strictly super-scribed as: "QUOTATION FOR SUPPLY OF ${itemNameEn.toUpperCase()} – DUE DATE: ${deadlineDate}".
2. Addressed To: The envelope must be addressed directly to: The Medical Superintendent, Government Hospital, Virudhachalam – 606 001, Cuddalore District.
3. Pricing & Taxes: Rates quoted must clearly indicate basic price, applicable GST rate & amount, and total landed cost. No extra freight or installation charges will be entertained.
4. Submission Deadline: Sealed quotations must reach this office either by registered post or in person on or before ${deadlineDate} by 5:00 PM.
5. Quotations received after the specified date and time will be summarily rejected.
6. The undersigned reserves the right to accept or reject any or all quotations without assigning any reason thereof.

Thanking you,

Yours faithfully,

Medical Superintendent,
Government Hospital, Virudhachalam.`;
    }
  } else if (isRepair) {
    // ---- EQUIPMENT REPAIR / SERVICE REQUISITION ----
    if (isTamil) {
      subject = `பொருள்: மருத்துவக் கருவிகள் - அரசு தலைமை மருத்துவமனை, விருத்தாசலம் - ${itemNameTa} பழுது - தகுதிவாய்ந்த பொறியாளரை அனுப்பி உடனடி பழுதுநீக்கம் செய்தல் - தொடர்பாக.`;
      reference = `பார்வை: 1. இவ்வலுவலக அவசர பிரிவு மருத்துவ அலுவலர் அறிக்கை, நாள்: ${curDate}.\n2. மருத்துவ உபகரண பராமரிப்பு நெறிமுறைகள்.`;

      bodyContent = `அன்புடையீர்,

பார்வை (1) மற்றும் (2)-ல் குறிப்பிட்டுள்ளவாறு, இவ்வலுவலக அரசு தலைமை மருத்துவமனையில் அவசர சிகிச்சை மற்றும் பொது அறுவை சிகிச்சை பிரிவில் இயங்கி வரும் ${itemNameTa} தொழில்நுட்பக் கோளாறு காரணமாக தற்போது இயங்காமல் பழுதடைந்துள்ளது.

இம்மருத்துவமனையில் நாள்தோறும் நூற்றுக்கணக்கான நோயாளிகளுக்கு அவசர சிகிச்சை அளிக்கப்பட்டு வருவதால், இக்கருவி செயல்படாத நிலையில் நோயாளிகளின் தொடர் சிகிச்சைக்கு மிகுந்த சிரமம் ஏற்படுகிறது.

எனவே, இவ்விஷயத்தில் தனி கவனம் செலுத்தி, தங்களது நிறுவன அங்கீகரிக்கப்பட்ட பயோ-மெடிக்கல் சேவை பொறியாளரை (Biomedical Service Engineer) உடனடியாக அரசு தலைமை மருத்துவமனை, விருத்தாசலத்திற்கு அனுப்பி வைத்து, கருவியினை முழுமையாக ஆய்வு செய்து உடனடியாக பழுதுநீக்கம் செய்து தருமாறு கனிவுடன் கேட்டுக்கொள்ளப்படுகிறது.

நன்றி,

தங்களின் உண்மையுள்ள,

மருத்துவ கண்காணிப்பாளர்,
அரசு தலைமை மருத்துவமனை, விருத்தாசலம்.`;
    } else {
      subject = `Sub: Medical Equipment – Government Hospital, Virudhachalam – Breakdown of ${itemNameEn} – Urgent Deputation of Service Engineer Requested – Regarding.`;
      reference = `Ref: 1. Duty Medical Officer Clinical Incident Report, Dated: ${curDate}.\n2. Equipment Maintenance & AMC Service Agreement.`;

      bodyContent = `Sir / Madam,

With reference to the subject and reference cited above, I have the honour to bring to your urgent notice that the ${itemNameEn} installed in our Emergency and Critical Care Department has developed a severe technical malfunction and is currently non-operational.

As this hospital handles critical trauma and acute emergency cases round the clock, the breakdown of this vital life-saving equipment severely compromises patient care and clinical workflow.

In view of the above urgency, you are earnestly requested to depute an authorized Senior Biomedical Service Engineer to Government Hospital, Virudhachalam immediately to inspect the equipment, rectify the breakdown, and restore full operational functionality at the earliest.

Thanking you,

Yours faithfully,

Medical Superintendent,
Government Hospital, Virudhachalam.`;
    }
  } else if (isSanction) {
    // ---- ADMINISTRATIVE & FINANCIAL SANCTION ----
    const topic = text.length > 5 ? text.split('\n')[0].slice(0, 70) : 'மருத்துவமனை கட்டமைப்பு வசதி மேம்பாடு';
    if (isTamil) {
      subject = `பொருள்: மருத்துவ நிருவாகம் - அரசு தலைமை மருத்துவமனை, விருத்தாசலம் - ${topic} - உரிய நிருவாக மற்றும் நிதி அனுமதி வழங்குதல் - தொடர்பாக.`;
      reference = `பார்வை: 1. இவ்வலுவலக கோப்பு ந.க.எண் / ${curYear}, நாள்: ${curDate}.\n2. தமிழ்நாடு அரசு மருத்துவ மற்றும் ஊரக நலப்பணிகள் இயக்கக வழிகாட்டு நெறிமுறைகள்.`;

      bodyContent = `வணக்கம்,

பார்வை (1) மற்றும் (2)-ல் குறிப்பிட்டுள்ளவாறு, விருத்தாசலம் அரசு தலைமை மருத்துவமனை தொடர்பாக பணிவுடன் தெரிவித்துக் கொள்வது யாதெனில்:

இவ்வலுவலக அரசு தலைமை மருத்துவமனையில் நாள்தோறும் நூற்றுக்கணக்கான உள்நோயாளிகள் மற்றும் புறநோயாளிகள் தங்கி சிகிச்சை பெற்று வருகின்றனர். பொது மக்களுக்கு தரமான, விரிவான மருத்துவ சேவைகளை வழங்குவதற்கு ${topic} தொடர்பான பணி மற்றும் நிதி ஒதுக்கீடு அவசியமான ஒன்றாக உள்ளது.

எனவே, பொது மக்கள் மற்றும் நோயாளிகளின் நலனைக் கருத்தில் கொண்டு, மேற்கண்ட பொருள் மீது உடனடி கவனம் செலுத்தி, தகுந்த நிருவாக அனுமதி மற்றும் தேவையான நிதி ஒதுக்கீட்டினை வழங்கிடுமாறு கனிவுடன் கேட்டுக்கொள்ளப்படுகிறது.

நன்றி,

தங்களின் உண்மையுள்ள,

மருத்துவ கண்காணிப்பாளர்,
அரசு தலைமை மருத்துவமனை, விருத்தாசலம்.`;
    } else {
      subject = `Sub: Medical Administration – Government Hospital, Virudhachalam – ${topic} – Administrative & Financial Sanction Requested – Regarding.`;
      reference = `Ref: 1. This Office Letter R.Dis.No / ${curYear}, dated: ${curDate}.\n2. Directorate of Medical and Rural Health Services Standing Guidelines.`;

      bodyContent = `Sir / Madam,

With reference to the subject and references cited above, I have the honour to submit the following proposal for your kind consideration and administrative sanction:

Government Hospital, Virudhachalam serves as a primary referral and secondary healthcare hub for the surrounding rural and semi-urban population. In order to sustain comprehensive patient care, ${topic} is urgently warranted.

Adequate administrative approval and timely fund allocation will directly benefit poor and needy patients requiring specialized clinical attention.

Hence, it is earnestly requested that necessary administrative sanction and financial clearance may kindly be accorded at the earliest convenience.

Thanking you,

Yours faithfully,

Medical Superintendent,
Government Hospital, Virudhachalam.`;
    }
  } else {
    // ---- GENERAL OFFICIAL ADMINISTRATIVE LETTER ----
    const topic = text.length > 5 ? text.split('\n')[0].slice(0, 70) : 'மருத்துவ சேவைகள் நிருவாகம்';
    if (isTamil) {
      subject = `பொருள்: மருத்துவம் - அரசு தலைமை மருத்துவமனை, விருத்தாசலம் - ${topic} - உரிய நடவடிக்கை மேற்கொள்ளுதல் - தொடர்பாக.`;
      reference = `பார்வை: 1. இவ்வலுவலக கோப்பு ந.க.எண் / ${curYear}, நாள்: ${curDate}.\n2. அரசு நிருவாக வழிகாட்டு நெறிமுறைகள்.`;

      bodyContent = `வணக்கம்,

மேற்காணும் பொருள் மற்றும் பார்வை தொடர்பாக பணிவுடன் தெரிவித்துக் கொள்வது யாதெனில்:

விருத்தாசலம் அரசு தலைமை மருத்துவமனையின் அன்றாட நிருவாக செயல்பாடுகள் மற்றும் மருத்துவ சிகிச்சைப் பணிகளை மேம்படுத்துவதற்கு ${topic} தொடர்பான நடவடிக்கை அவசியமாகிறது.

எனவே, இவ்விஷயத்தில் கனிவான கவனம் செலுத்தி, உரிய துறைசார் நடவடிக்கைகளை மேற்கொண்டு அதன் விவரத்தை இவ்வலுவலகத்திற்கு அனுப்பி வைக்குமாறு கேட்டுக்கொள்ளப்படுகிறது.

நன்றி,

தங்களின் உண்மையுள்ள,

மருத்துவ கண்காணிப்பாளர்,
அரசு தலைமை மருத்துவமனை, விருத்தாசலம்.`;
    } else {
      subject = `Sub: Medical Administration – Government Hospital, Virudhachalam – ${topic} – Necessary Action Requested – Regarding.`;
      reference = `Ref: 1. This Office Letter R.Dis.No / ${curYear}, dated: ${curDate}.\n2. Government Standing Administrative Regulations.`;

      bodyContent = `Sir / Madam,

With reference to the subject and references cited above, I have the honour to communicate the following for your information and necessary official action:

In order to maintain optimum administrative efficiency and superior patient care delivery at Government Hospital, Virudhachalam, official attention regarding ${topic} is required.

It is therefore requested that appropriate departmental action may kindly be initiated at the earliest, and the status communicated to this office.

Thanking you,

Yours faithfully,

Medical Superintendent,
Government Hospital, Virudhachalam.`;
    }
  }

  return {
    subject,
    regarding: text.slice(0, 100),
    reference,
    bodyContent,
    receiverAddress,
    copyToAddress
  };
}

/**
 * Generate a complete, high-fidelity, printable HTML document for the official letter.
 * Supports 100% vector rendering of Tamil Unicode fonts (Nirmala UI, Noto Sans Tamil, Latha)
 * Eliminates signature overlap through proper CSS document flow and page-break rules.
 */
export function generatePrintableLetterHtml({
  selectedLetter = {},
  reply = {},
  role = 'Medical Superintendent',
  lang = 'TA',
  letterNo = ''
}) {
  const isTamil = lang === 'TA';
  const curDate = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
  const curYear = new Date().getFullYear();
  const displayLetterNo = letterNo || selectedLetter?.letterNo || `R.Dis.No. ${curYear} / GH-VDM`;

  const senderName = isTamil
    ? `நிலைய மருத்துவ அலுவலர் / மருத்துவ கண்காணிப்பாளர்,\nஅரசு தலைமை மருத்துவமனை, விருத்தாசலம் - 606 001,\nகடலூர் மாவட்டம்.`
    : `The Medical Superintendent / Resident Medical Officer,\nGovernment Hospital, Virudhachalam - 606 001,\nCuddalore District.`;

  const receiverHtml = (reply.receiverAddress || (isTamil ? 'பெறுநர் முகவரி' : 'To Address'))
    .replace(/\n/g, '<br/>');

  const copyToHtml = reply.copyToAddress
    ? reply.copyToAddress.replace(/\n/g, '<br/>')
    : '';

  const bodyParagraphs = (reply.bodyContent || '')
    .split('\n\n')
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => `<p style="margin: 0 0 14px 0; text-align: justify; line-height: 1.65;">${p.replace(/\n/g, '<br/>')}</p>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="${isTamil ? 'ta' : 'en'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Draft_${(displayLetterNo).replace(/[\/\\]/g, '-')}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 18mm 20mm 20mm 20mm;
    }
    *, *:before, *:after {
      box-sizing: border-box;
    }
    body {
      font-family: 'Nirmala UI', 'Noto Sans Tamil', 'Latha', 'Segoe UI', Arial, sans-serif;
      font-size: 11pt;
      line-height: 1.6;
      color: #111827;
      background-color: #f1f5f9;
      margin: 0;
      padding: 20px;
      -webkit-font-smoothing: antialiased;
    }
    .no-print-bar {
      max-width: 210mm;
      margin: 0 auto 16px auto;
      background: #1e3a8a;
      color: #ffffff;
      padding: 12px 20px;
      border-radius: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
    }
    .no-print-bar button {
      background: #ffffff;
      color: #1e3a8a;
      font-weight: 700;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.95rem;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.15);
    }
    .no-print-bar button:hover {
      background: #eff6ff;
    }
    .page-container {
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto;
      background: #ffffff;
      padding: 22mm 24mm 24mm 24mm;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1);
      position: relative;
    }
    .header-crest {
      text-align: center;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .header-crest .gov-title {
      font-size: 13pt;
      font-weight: 800;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      color: #0f172a;
      margin: 0 0 2px 0;
    }
    .header-crest .dept-title {
      font-size: 11pt;
      font-weight: 700;
      color: #334155;
      margin: 0 0 2px 0;
    }
    .header-crest .hosp-title {
      font-size: 12pt;
      font-weight: 800;
      color: #1e3a8a;
      margin: 0;
    }
    .meta-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 18px;
    }
    .meta-table td {
      vertical-align: top;
      font-size: 10.5pt;
    }
    .subject-block {
      margin: 16px 0 12px 0;
      font-weight: 700;
      text-align: justify;
      line-height: 1.5;
    }
    .reference-block {
      margin: 0 0 18px 0;
      font-size: 10.5pt;
      line-height: 1.5;
    }
    .body-content {
      font-size: 11pt;
      margin-bottom: 30px;
    }
    .signature-container {
      page-break-inside: avoid;
      break-inside: avoid;
      margin-top: 35px;
      margin-bottom: 25px;
      display: flex;
      justify-content: flex-end;
      text-align: right;
    }
    .signature-box {
      display: inline-block;
      min-width: 220px;
      font-weight: 700;
      line-height: 1.5;
    }
    .copy-to-block {
      page-break-inside: avoid;
      break-inside: avoid;
      margin-top: 25px;
      border-top: 1px dashed #cbd5e1;
      padding-top: 12px;
      font-size: 10pt;
      line-height: 1.5;
      color: #334155;
    }

    @media print {
      body {
        background: #ffffff !important;
        padding: 0 !important;
      }
      .no-print-bar {
        display: none !important;
      }
      .page-container {
        width: 100% !important;
        min-height: auto !important;
        margin: 0 !important;
        padding: 0 !important;
        box-shadow: none !important;
      }
    }
  </style>
</head>
<body>

  <!-- Screen Top Bar with Print/Save action -->
  <div class="no-print-bar">
    <div>
      <span style="font-size: 1.05rem; font-weight: 700;">🖨️ Official Letter Preview (அரசு கடித முன்னோட்டம்)</span>
      <span style="display: block; font-size: 0.8rem; opacity: 0.9; margin-top: 2px;">
        💡 To Save as PDF: Select <strong>"Save as PDF"</strong> in the Destination dropdown.
      </span>
    </div>
    <div style="display: flex; gap: 10px;">
      <button onclick="window.print()">
        <span>🖨️ Print / Save as PDF</span>
      </button>
      <button onclick="window.close()" style="background: rgba(255,255,255,0.15); color: #ffffff;">
        <span>✕ Close</span>
      </button>
    </div>
  </div>

  <div class="page-container">
    <!-- Header Letterhead -->
    <div class="header-crest">
      <div class="gov-title">${isTamil ? 'தமிழ்நாடு அரசு' : 'GOVERNMENT OF TAMIL NADU'}</div>
      <div class="dept-title">${isTamil ? 'மக்கள் நல்வாழ்வு மற்றும் குடும்ப நலத்துறை' : 'HEALTH AND FAMILY WELFARE DEPARTMENT'}</div>
      <div class="hosp-title">${isTamil ? 'அரசு தலைமை மருத்துவமனை, விருத்தாசலம் - 606 001' : 'GOVERNMENT HOSPITAL, VIRUDHACHALAM - 606 001'}</div>
    </div>

    <!-- Letter Reference & Date -->
    <table class="meta-table">
      <tr>
        <td style="width: 60%;">
          <strong>${isTamil ? 'ந.க. எண்:' : 'R.Dis. No:'}</strong> ${displayLetterNo}
        </td>
        <td style="width: 40%; text-align: right;">
          <strong>${isTamil ? 'நாள்:' : 'Date:'}</strong> ${curDate}
        </td>
      </tr>
    </table>

    <!-- Sender & Receiver -->
    <table class="meta-table" style="margin-bottom: 12px;">
      <tr>
        <td style="width: 50%; padding-right: 15px;">
          <strong>${isTamil ? 'அனுப்புநர் (From):' : 'From:'}</strong><br/>
          ${senderName.replace(/\n/g, '<br/>')}
        </td>
        <td style="width: 50%; padding-left: 15px;">
          <strong>${isTamil ? 'பெறுநர் (To):' : 'To:'}</strong><br/>
          ${receiverHtml}
        </td>
      </tr>
    </table>

    <!-- Subject -->
    <div class="subject-block">
      ${reply.subject || (isTamil ? 'பொருள்: மருத்துவ சேவை - தொடர்பாக.' : 'Sub: Medical Services – Regarding.')}
    </div>

    <!-- Reference -->
    ${reply.reference ? `
      <div class="reference-block">
        <strong>${isTamil ? 'பார்வை:' : 'Ref:'}</strong><br/>
        ${reply.reference.replace(/\n/g, '<br/>')}
      </div>
    ` : ''}

    <!-- Body -->
    <div class="body-content">
      ${bodyParagraphs}
    </div>

    <!-- Dynamic Non-Overlapping Signature -->
    <div class="signature-container">
      <div class="signature-box">
        <br/><br/>
        <div>${isTamil ? 'மருத்துவ கண்காணிப்பாளர் / நிலைய மருத்துவ அலுவலர்,' : 'Medical Superintendent / RMO,'}</div>
        <div>${isTamil ? 'அரசு தலைமை மருத்துவமனை, விருத்தாசலம்.' : 'Government Hospital, Virudhachalam.'}</div>
      </div>
    </div>

    <!-- Copy To Section -->
    ${copyToHtml ? `
      <div class="copy-to-block">
        <strong>${isTamil ? 'நகல் (Copy to):' : 'Copy to:'}</strong><br/>
        ${copyToHtml}
      </div>
    ` : ''}
  </div>

</body>
</html>`;
}
