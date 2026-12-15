खल हिसाब — Android पर इंस्टॉल होने वाला वेब ऐप

महत्वपूर्ण:
- यह एक installable PWA है। इसे HTTPS पर होस्ट करने के बाद Android Chrome में खोलें।
- Chrome मेन्यू > "Add to Home screen" / "Install app" चुनें।
- इस ZIP में APK नहीं है। APK बनाने के लिए Android wrapper/Android Studio की अलग build प्रक्रिया चाहिए।
- रिकॉर्ड पहले फोन में सेव होते हैं। ऑनलाइन सिंक और क्लाउड बैकअप चालू करने के लिए Firebase सेटअप जरूरी है।

Firebase ऑनलाइन बैकअप सेटअप:
1. https://console.firebase.google.com/ पर Google खाते से Firebase project बनाएं।
2. Project settings > Your apps > Web app बनाकर Firebase config प्राप्त करें।
3. Authentication > Sign-in method में Google provider चालू करें।
4. Firestore Database बनाएं।
5. Firestore Rules में FIRESTORE_RULES.txt की rules कॉपी करके Publish करें।
6. ऐप खोलें, Firebase API Key, Auth Domain, Project ID और App ID भरकर "सेटिंग सेव करें" दबाएं।
7. "Google से लॉगिन / सिंक" दबाएं। उसी Google खाते से दोबारा लॉगिन करने पर रिकॉर्ड क्लाउड से सिंक होंगे।

होस्टिंग:
- इन फाइलों को Firebase Hosting, GitHub Pages या किसी HTTPS static hosting पर अपलोड करें।
- Firebase Hosting के लिए Firebase CLI से `firebase init hosting` और `firebase deploy` किया जा सकता है।

डेटा:
- CSV डाउनलोड बटन से Excel में खुलने वाली CSV कॉपी मिलती है।
- ऑनलाइन बैकअप के लिए इंटरनेट और Firebase कॉन्फ़िगरेशन आवश्यक हैं।
- डिलीट किया गया रिकॉर्ड क्लाउड से भी हटता है।
