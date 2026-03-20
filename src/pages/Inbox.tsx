import { useState, useEffect, useRef } from "react";
import { auth, db } from "../firebase";
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  orderBy, 
  serverTimestamp,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc
} from "firebase/firestore";
import { 
  Send, 
  Sparkles, 
  RefreshCw, 
  Check, 
  Plus,
  User,
  MessageSquare,
  UserPlus,
  ChevronLeft,
  Phone,
  Info,
  Calendar,
  Clock,
  MapPin,
  X,
  Smartphone,
  Archive,
  Trash2,
  ArchiveRestore,
  Inbox as InboxIcon,
  Loader2,
  AlertCircle,
  CheckCircle,
  FileText,
  DollarSign
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { generateAiReply, rewriteMessage, fixGrammar, makeProfessional, makeShorter, translateToEnglish } from "../services/geminiService";
import { Business, Client, Message, Quote } from "../types";
import { cn } from "../lib/utils";

export default function Inbox() {
  const navigate = useNavigate();
  const location = useLocation();
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiPanelTab, setAiPanelTab] = useState<"suggest" | "edit" | "translate">("suggest");
  const [editText, setEditText] = useState("");
  const [isFixing, setIsFixing] = useState(false);
  const [translateInput, setTranslateInput] = useState("");
  const [translateResult, setTranslateResult] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateLang, setTranslateLang] = useState("Portuguese");
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [isSendingBulk, setIsSendingBulk] = useState(false);
  const [businessInfo, setBusinessInfo] = useState<Business | null>(null);
  const [showChatOnMobile, setShowChatOnMobile] = useState(false);
  const [currentTab, setCurrentTab] = useState<"active" | "tomorrow" | "followup" | "archive">("active");
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("");
  const [bookingPrice, setBookingPrice] = useState("");
  const [bookingAddress, setBookingAddress] = useState("");
  const [bookingNotes, setBookingNotes] = useState("");
  const [isBooking, setIsBooking] = useState(false);
  const [showTimeSuggestions, setShowTimeSuggestions] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showInvoiceConfirm, setShowInvoiceConfirm] = useState(false);
  const [hasPaidBooking, setHasPaidBooking] = useState(false);
  const [paidBooking, setPaidBooking] = useState<any | null>(null);
  const [clientToDelete, setClientToDelete] = useState<string | null>(null);
  const [futureBooking, setFutureBooking] = useState<{ date: string; id: string } | null>(null);
  const [isCheckingBookings, setIsCheckingBookings] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!auth.currentUser) return;

    // Fetch business info for AI and WhatsApp status
    const unsubscribeBusiness = onSnapshot(doc(db, "businesses", auth.currentUser.uid), (snap) => {
      if (snap.exists()) setBusinessInfo(snap.data() as Business);
    });

    // Fetch clients
    const q = query(collection(db, "clients"), where("userId", "==", auth.currentUser.uid));
    const unsubscribe = onSnapshot(q, (snap) => {
      const clientList = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client));
      setClients(clientList);
      
      // Handle navigation from Quote Generator
      const stateClientId = location.state?.selectedClientId;
      if (stateClientId) {
        const targetClient = clientList.find(c => c.id === stateClientId);
        if (targetClient) {
          setSelectedClient(targetClient);
          setShowChatOnMobile(true);
        }
      } else if (clientList.length > 0 && !selectedClient && window.innerWidth > 1024) {
        // Only auto-select if not coming from a specific state and if there are active clients
        const activeClients = clientList.filter(c => !c.status || c.status === "active");
        if (activeClients.length > 0) {
          setSelectedClient(activeClients[0]);
        }
      }
    });

    // Fetch quotes for Following Up
    const quotesQ = query(collection(db, "quotes"), where("userId", "==", auth.currentUser.uid));
    const unsubscribeQuotes = onSnapshot(quotesQ, (snap) => {
      setQuotes(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Quote)));
    });

    // Fetch bookings for Confirmations
    const bookingsQ = query(collection(db, "bookings"), where("userId", "==", auth.currentUser.uid));
    const unsubscribeBookings = onSnapshot(bookingsQ, (snap) => {
      setBookings(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubscribe();
      unsubscribeBusiness();
      unsubscribeQuotes();
      unsubscribeBookings();
    };
  }, []);

  useEffect(() => {
    if (!selectedClient || !auth.currentUser) return;

    const q = query(
      collection(db, "messages"),
      where("userId", "==", auth.currentUser.uid),
      where("clientId", "==", selectedClient.id),
      orderBy("timestamp", "asc")
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const msgList = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
      setMessages(msgList);
      
      // If last message is from client, trigger AI suggestion
      const lastMsg = msgList[msgList.length - 1];
      if (lastMsg && lastMsg.sender === "client" && !aiSuggestion && !isGenerating) {
        handleGenerateAi(lastMsg.text);
      }
    });

    return () => unsubscribe();
  }, [selectedClient]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!selectedClient || !auth.currentUser) {
      setHasPaidBooking(false);
      setPaidBooking(null);
      return;
    }

    const q = query(
      collection(db, "bookings"),
      where("userId", "==", auth.currentUser.uid),
      where("clientName", "==", selectedClient.name),
      where("status", "==", "completed"),
      where("paymentStatus", "==", "paid")
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        const sorted = snap.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .sort((a: any, b: any) => b.date.localeCompare(a.date));
        
        setPaidBooking(sorted[0]);
        setHasPaidBooking(true);
      } else {
        setHasPaidBooking(false);
        setPaidBooking(null);
      }
    });

    return () => unsubscribe();
  }, [selectedClient]);

  const handleSendInvoice = async () => {
    if (!selectedClient || !paidBooking || !auth.currentUser) return;

    const invoiceText = `📄 INVOICE #${paidBooking.id.slice(0, 8)}\n\nClient: ${selectedClient.name}\nDate: ${new Date(paidBooking.date).toLocaleDateString()}\nService: ${paidBooking.serviceType || "Cleaning Service"}\nAmount: $${(paidBooking.price || 0).toFixed(2)}\nStatus: PAID\n\nThank you for your business!`;

    try {
      await addDoc(collection(db, "messages"), {
        userId: auth.currentUser.uid,
        clientId: selectedClient.id,
        text: invoiceText,
        sender: "business",
        timestamp: serverTimestamp()
      });
      
      await updateDoc(doc(db, "clients", selectedClient.id!), {
        lastMessage: "Invoice sent",
        lastMessageTimestamp: serverTimestamp()
      });
      
      setShowInvoiceConfirm(false);
    } catch (err) {
      console.error("Error sending invoice:", err);
      alert("Error sending invoice.");
    }
  };

  const handlePreviewInvoice = () => {
    if (!selectedClient || !paidBooking || !businessInfo) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Header
    if (businessInfo.logoUrl) {
      try {
        doc.addImage(businessInfo.logoUrl, 'PNG', 15, 15, 30, 30);
      } catch (e) {
        console.error("Could not load logo", e);
      }
    }

    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text("INVOICE", pageWidth - 15, 25, { align: "right" });

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Invoice #: ${paidBooking.id.slice(0, 8).toUpperCase()}`, pageWidth - 15, 32, { align: "right" });
    doc.text(`Date: ${new Date().toLocaleDateString()}`, pageWidth - 15, 37, { align: "right" });

    // Business Info
    doc.setFont("helvetica", "bold");
    doc.text(businessInfo.name, 15, 55);
    doc.setFont("helvetica", "normal");
    if (businessInfo.address) doc.text(businessInfo.address, 15, 60);
    if (businessInfo.phone) doc.text(`Phone: ${businessInfo.phone}`, 15, 65);
    if (businessInfo.email) doc.text(`Email: ${businessInfo.email}`, 15, 70);
    if (businessInfo.gstNumber) doc.text(`ABN/GST: ${businessInfo.gstNumber}`, 15, 75);

    // Client Info
    doc.setFont("helvetica", "bold");
    doc.text("BILL TO:", 15, 90);
    doc.setFont("helvetica", "normal");
    doc.text(selectedClient.name, 15, 95);
    if (selectedClient.address) doc.text(selectedClient.address, 15, 100);
    if (selectedClient.phone) doc.text(selectedClient.phone, 15, 105);

    // Table
    const subtotal = paidBooking.price || 0;
    const gstRate = businessInfo.gstRate || 0;
    const gstAmount = subtotal * (gstRate / 100);
    const total = subtotal + gstAmount;

    autoTable(doc, {
      startY: 115,
      head: [['Description', 'Date', 'Time', 'Amount']],
      body: [
        [
          paidBooking.serviceType || "Cleaning Service",
          new Date(paidBooking.date).toLocaleDateString(),
          paidBooking.time || "N/A",
          `$${subtotal.toFixed(2)}`
        ]
      ],
      theme: 'striped',
      headStyles: { fillColor: [24, 24, 27] },
    });

    // Totals
    const finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFont("helvetica", "normal");
    doc.text("Subtotal:", pageWidth - 60, finalY);
    doc.text(`$${subtotal.toFixed(2)}`, pageWidth - 15, finalY, { align: "right" });

    if (gstRate > 0) {
      doc.text(`GST (${gstRate}%):`, pageWidth - 60, finalY + 7);
      doc.text(`$${gstAmount.toFixed(2)}`, pageWidth - 15, finalY + 7, { align: "right" });
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("Total Paid:", pageWidth - 60, finalY + 17);
    doc.text(`$${total.toFixed(2)}`, pageWidth - 15, finalY + 17, { align: "right" });

    // Footer
    doc.setFontSize(10);
    doc.setFont("helvetica", "italic");
    doc.text("Thank you for your business!", pageWidth / 2, finalY + 40, { align: "center" });

    // Open in new tab
    const pdfUrl = doc.output('bloburl');
    window.open(pdfUrl, '_blank');
  };

  const handleGenerateAi = async (text: string) => {
    if (!businessInfo || !selectedClient) return;
    setIsGenerating(true);
    setShowAiPanel(true);
    setAiPanelTab("suggest");
    try {
      const reply = await generateAiReply(text, businessInfo, selectedClient.name);
      setAiSuggestion(reply);
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFixEdit = async (mode: "grammar" | "professional" | "shorter") => {
    if (!editText.trim()) return;
    setIsFixing(true);
    try {
      let result = "";
      if (mode === "grammar") result = await fixGrammar(editText);
      else if (mode === "professional") result = await makeProfessional(editText, businessInfo?.name || "CleanFlow");
      else result = await makeShorter(editText);
      setEditText(result);
    } catch (err) { console.error(err); }
    finally { setIsFixing(false); }
  };

  const handleTranslate = async () => {
    if (!translateInput.trim()) return;
    setIsTranslating(true);
    try {
      const result = await translateToEnglish(translateInput, translateLang);
      setTranslateResult(result);
    } catch (err) { console.error(err); }
    finally { setIsTranslating(false); }
  };

  const handleRewriteMessage = async () => {
    if (!businessInfo || !newMessage.trim()) return;
    setIsRewriting(true);
    try {
      const rewritten = await rewriteMessage(newMessage, businessInfo);
      setNewMessage(rewritten);
    } catch (err) {
      console.error(err);
    } finally {
      setIsRewriting(false);
    }
  };

  const handleSendMessageToClient = async (client: Client, text: string, sender: "business" | "ai" = "business") => {
    if (!auth.currentUser || !text.trim()) return;

    await addDoc(collection(db, "messages"), {
      userId: auth.currentUser.uid,
      clientId: client.id,
      text: text,
      sender: sender,
      source: businessInfo?.whatsappConnected ? "whatsapp" : "app",
      timestamp: serverTimestamp()
    });
  };

  const handleSendMessage = async (text: string, sender: "business" | "ai" = "business") => {
    if (!selectedClient) return;
    await handleSendMessageToClient(selectedClient, text, sender);
    setNewMessage("");
    setAiSuggestion(null);
  };

  const handleSendBulk = async () => {
    if (!filteredClients.length) return;
    setIsSendingBulk(true);
    try {
      for (const client of filteredClients) {
        const message = getPreparedMessage(client);
        if (message) {
          await handleSendMessageToClient(client, message);
        }
      }
      // After sending bulk, maybe switch back to active or show success
      setCurrentTab("active");
    } catch (err) {
      console.error(err);
    } finally {
      setIsSendingBulk(false);
    }
  };

  const handleArchiveClient = async (clientId: string, archive: boolean) => {
    if (!auth.currentUser) return;
    try {
      await updateDoc(doc(db, "clients", clientId), {
        status: archive ? "archived" : "active"
      });
      if (selectedClient?.id === clientId) {
        setSelectedClient(null);
        setShowChatOnMobile(false);
      }
    } catch (err) {
      console.error("Error archiving client:", err);
    }
  };

  const handleDeleteClient = async (clientId: string) => {
    if (!auth.currentUser) return;
    
    setClientToDelete(clientId);
    setFutureBooking(null);
    setIsCheckingBookings(true);
    setShowDeleteConfirm(true); // Show modal immediately with loading state if needed
    
    try {
      const today = new Date().toISOString().split('T')[0];
      const q = query(
        collection(db, "bookings"), 
        where("userId", "==", auth.currentUser.uid),
        where("clientId", "==", clientId),
        where("status", "==", "scheduled")
      );
      const snap = await getDocs(q);
      const bookings = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
      
      // Find the first future booking
      const future = bookings.find(b => b.date >= today);
      if (future) {
        setFutureBooking({ date: future.date, id: future.id });
      }
    } catch (err) {
      console.error("Error checking for future bookings:", err);
    } finally {
      setIsCheckingBookings(false);
    }
  };

  const confirmDeleteClient = async () => {
    if (!auth.currentUser || !clientToDelete || isCheckingBookings) return;
    
    const idToDelete = clientToDelete;
    const bookingToDelete = futureBooking;
    
    // Optimistically update UI
    setShowDeleteConfirm(false);
    if (selectedClient?.id === idToDelete) {
      setSelectedClient(null);
      setShowChatOnMobile(false);
    }
    setClientToDelete(null);
    setFutureBooking(null);

    try {
      // Delete the client
      await deleteDoc(doc(db, "clients", idToDelete));
      
      // If there's a future booking, cancel it
      if (bookingToDelete) {
        await deleteDoc(doc(db, "bookings", bookingToDelete.id));
      }

      // Also delete messages for this client to be clean
      const msgQuery = query(
        collection(db, "messages"), 
        where("userId", "==", auth.currentUser.uid),
        where("clientId", "==", idToDelete)
      );
      const msgSnap = await getDocs(msgQuery);
      const deletePromises = msgSnap.docs.map(msgDoc => deleteDoc(doc(db, "messages", msgDoc.id)));
      await Promise.all(deletePromises);
    } catch (err) {
      console.error("Error deleting client:", err);
      // We don't necessarily want to revert the UI state here as the client is likely gone or in an inconsistent state
      setError("Failed to delete client completely. Please refresh.");
    }
  };

  const handleOpenBookingModal = () => {
    if (!selectedClient) return;
    
    // Reset fields
    setBookingDate("");
    setBookingTime("");
    setBookingPrice("");
    setBookingAddress("");
    setBookingNotes("");

    // Look at the last 5 messages for context, reversed to get most recent first
    const clientMessages = [...messages].filter(m => m.clientId === selectedClient.id).reverse().slice(0, 5);
    const allText = clientMessages.map(m => m.text).join(" ").toLowerCase();
    
    // 1. Extract Price (e.g., $150, 150 dollars)
    const priceMatch = allText.match(/\$?(\d{2,4})(\s?dollars?|\s?aud)?/);
    if (priceMatch && priceMatch[1]) {
      setBookingPrice(priceMatch[1]);
    }

    // 2. Extract Time (e.g., 10:30, 10am, 2pm, 10:am)
    // Improved regex to be more flexible with colons and am/pm
    const timeMatch = allText.match(/(\d{1,2}(:\d{0,2})?\s?(am|pm|h))/i) || allText.match(/(\d{1,2}:\d{2})/i);
    if (timeMatch) {
      setBookingTime(timeMatch[0].toUpperCase());
    }

    // 3. Extract Date (e.g., tomorrow, today, next monday, 25th)
    const today = new Date();
    if (allText.includes("tomorrow")) {
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);
      setBookingDate(tomorrow.toISOString().split('T')[0]);
    } else if (allText.includes("today")) {
      setBookingDate(today.toISOString().split('T')[0]);
    } else {
      // Check for days of the week
      const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
      for (let i = 0; i < days.length; i++) {
        if (allText.includes(days[i])) {
          const targetDay = i;
          const currentDay = today.getDay();
          let daysUntil = targetDay - currentDay;
          if (daysUntil <= 0) daysUntil += 7;
          
          const targetDate = new Date(today);
          targetDate.setDate(today.getDate() + daysUntil);
          setBookingDate(targetDate.toISOString().split('T')[0]);
          break;
        }
      }
    }

    // 4. Extract Address (Look for common address patterns)
    const streetTypes = ["st", "rd", "ave", "lane", "drive", "blvd", "court", "way", "terrace", "pde", "pl", "cl", "cct", "hwy", "tce"];
    const streetRegex = new RegExp(`\\d+\\s+[a-z\\s]+(${streetTypes.join("|")})`, "i");
    
    for (const msg of clientMessages) {
      const match = msg.text.match(streetRegex);
      if (match) {
        setBookingAddress(match[0]);
        break;
      }
    }

    // Fallback to client's saved address if no address found in chat
    if (!bookingAddress && selectedClient.address) {
      // setBookingAddress(selectedClient.address); 
      // User said: "if not there don't do anything and leave it blank to confirm"
      // So I will leave it blank if not found in chat.
    }

    setShowBookingModal(true);
  };

  const timeSuggestions = Array.from({ length: 24 * 2 }, (_, i) => {
    const hour = Math.floor(i / 2);
    const minute = i % 2 === 0 ? "00" : "30";
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;
    return `${displayHour}:${minute} ${ampm}`;
  });

  const handleCreateBooking = async () => {
    if (!auth.currentUser || !selectedClient) return;
    
    if (!bookingDate) {
      setError("Please select a Date");
      return;
    }
    if (!bookingTime) {
      setError("Please enter a Time");
      return;
    }

    setIsBooking(true);
    setError(null);

    try {
      await addDoc(collection(db, "bookings"), {
        userId: auth.currentUser.uid,
        clientId: selectedClient.id,
        clientName: selectedClient.name,
        address: bookingAddress || selectedClient.address || "No address provided",
        serviceType: "General Clean",
        date: bookingDate,
        time: bookingTime,
        status: "scheduled",
        price: parseFloat(bookingPrice) || 0,
        paymentStatus: "pending",
        notes: bookingNotes,
        timestamp: serverTimestamp()
      });
      
      await handleSendMessage(`📅 Confirmed! I've booked your cleaning for ${new Date(bookingDate).toLocaleDateString()} at ${bookingTime}.`, "business");
      
      setShowBookingModal(false);
      setBookingDate("");
      setBookingTime("");
      setBookingPrice("");
      setBookingAddress("");
      setBookingNotes("");
      
      // Redirect to schedule page
      navigate("/schedule");
    } catch (err: any) {
      console.error("Booking Error:", err);
      setError(err.message || "Failed to create booking. Please try again.");
    } finally {
      setIsBooking(false);
    }
  };

  const createTestClient = async () => {
    if (!auth.currentUser) return;
    try {
      const clientRef = await addDoc(collection(db, "clients"), {
        userId: auth.currentUser.uid,
        name: "Test Client (Demo)",
        phone: "+61 400 000 000",
        address: "123 Demo St, Perth",
        totalJobs: 0,
        totalRevenue: 0
      });

      await addDoc(collection(db, "messages"), {
        userId: auth.currentUser.uid,
        clientId: clientRef.id,
        text: "Hi, I'm interested in a house clean for my 3 bedroom home in Subiaco. How much do you charge?",
        sender: "client",
        timestamp: serverTimestamp()
      });
    } catch (err) {
      console.error(err);
    }
  };

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const filteredClients = clients.filter(c => {
    if (currentTab === "archive") return c.status === "archived";
    if (currentTab === "active") return !c.status || c.status === "active";
    if (currentTab === "tomorrow") {
      const clientBookings = bookings.filter(b => b.clientId === c.id);
      return clientBookings.some(b => b.date === tomorrowStr && b.status === "scheduled");
    }
    if (currentTab === "followup") {
      const clientQuotes = quotes.filter(q => q.clientId === c.id);
      return clientQuotes.some(q => q.status === "sent");
    }
    return true;
  });

  const getPreparedMessage = (client: Client) => {
    if (currentTab === "followup") {
      const quote = quotes.find(q => q.clientId === client.id && q.status === "sent");
      return `Hi ${client.name}, just following up on the quote I sent for your ${quote?.serviceType || "cleaning"}. Would you like to go ahead and book a time?`;
    }
    if (currentTab === "tomorrow") {
      const booking = bookings.find(b => b.clientId === client.id && b.date === tomorrowStr && b.status === "scheduled");
      return `Hi ${client.name}, thanks for choosing us! Just confirming we'll be there tomorrow at ${booking?.time} at ${booking?.address || client.address}. Please let us know if no one will be home or if the key will be left somewhere hidden.`;
    }
    return "";
  };

  return (
    <div className="flex h-[calc(100vh-10rem)] lg:h-[calc(100vh-8rem)] overflow-hidden rounded-[40px] border border-zinc-200 bg-white shadow-2xl shadow-zinc-200/50">
      {/* Client List */}
      <div className={cn(
        "w-full lg:w-96 border-r border-zinc-100 flex flex-col transition-all bg-white",
        showChatOnMobile ? "hidden lg:flex" : "flex"
      )}>
        <div className="p-8 border-b border-zinc-100 space-y-4 bg-white/50 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-black tracking-tight text-zinc-900">Inbox</h3>
            <button 
              onClick={createTestClient}
              className="h-12 w-12 flex items-center justify-center rounded-2xl hover:bg-emerald-50 text-zinc-400 hover:text-emerald-600 transition-all border border-zinc-100"
              title="Create Test Client"
            >
              <UserPlus size={20} />
            </button>
          </div>
          
          <div className="flex bg-zinc-100 p-1 rounded-2xl relative">
            {[
              { id: "active", label: "Active", icon: InboxIcon },
              { id: "tomorrow", label: "Tomorrow", icon: CheckCircle },
              { id: "followup", label: "Follow-up", icon: RefreshCw },
              { id: "archive", label: "Archive", icon: Archive },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCurrentTab(tab.id as any)}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2 px-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all relative z-10",
                  currentTab === tab.id ? "text-emerald-600" : "text-zinc-400 hover:text-zinc-600"
                )}
              >
                {currentTab === tab.id && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 bg-white rounded-xl shadow-sm"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <span className="relative z-20 flex items-center gap-2">
                  <tab.icon size={14} /> {tab.label}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto no-scrollbar">
          <AnimatePresence mode="popLayout">
            {filteredClients.length > 0 ? (
              filteredClients.map((client, index) => (
                <motion.button
                  key={client.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: index * 0.03 }}
                  onClick={() => {
                    setSelectedClient(client);
                    setAiSuggestion(null);
                    setShowChatOnMobile(true);
                  }}
                  className={cn(
                    "flex w-full items-center gap-4 p-6 text-left transition-all hover:bg-emerald-50/30 border-b border-zinc-50 relative group",
                    selectedClient?.id === client.id && "bg-emerald-50/50"
                  )}
                >
                  {selectedClient?.id === client.id && (
                    <motion.div 
                      layoutId="activeIndicator"
                      className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500" 
                    />
                  )}
                  <div className={cn(
                    "flex h-14 w-14 items-center justify-center rounded-2xl transition-all shrink-0 font-black text-lg",
                    selectedClient?.id === client.id ? "bg-emerald-500 text-white shadow-lg shadow-emerald-200" : "bg-zinc-100 text-zinc-400"
                  )}>
                    {client.name[0]}
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-black truncate text-zinc-900 tracking-tight">{client.name}</p>
                      <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">10:45 AM</span>
                    </div>
                    <p className="text-xs font-bold text-zinc-500 truncate tracking-tight">
                      {client.id === selectedClient?.id ? "Active now" : "Click to view messages"}
                    </p>
                  </div>
                </motion.button>
              ))
            ) : (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-12 text-center space-y-4"
              >
                <div className="h-20 w-20 bg-zinc-50 rounded-[24px] flex items-center justify-center mx-auto text-zinc-200">
                  <MessageSquare size={32} />
                </div>
                <div className="max-w-xs mx-auto">
                  <p className="text-zinc-900 font-black text-lg tracking-tight">No messages yet</p>
                  <p className="text-zinc-500 font-medium text-sm mt-1">Your client conversations will appear here.</p>
                </div>
                <button 
                  onClick={createTestClient}
                  className="btn-secondary py-3 px-6 text-xs"
                >
                  Create test client
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Chat Area / Bulk View */}
      <div className={cn(
        "flex-1 flex flex-col bg-zinc-50/30 transition-all",
        !showChatOnMobile ? "hidden lg:flex" : "flex"
      )}>
        {currentTab === "followup" || currentTab === "tomorrow" ? (
          <div className="flex-1 flex flex-col p-8 lg:p-12 overflow-y-auto no-scrollbar bg-white">
            <div className="max-w-4xl mx-auto w-full space-y-12">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-4xl font-black text-zinc-900 tracking-tight mb-2">
                    {currentTab === "followup" ? "Follow Up Queue" : "Tomorrow's Jobs"}
                  </h2>
                  <p className="text-zinc-500 font-bold">
                    {filteredClients.length} clients ready for {currentTab === "followup" ? "follow up" : "confirmation"}
                  </p>
                </div>
                <button
                  onClick={handleSendBulk}
                  disabled={isSendingBulk || filteredClients.length === 0}
                  className="btn-primary py-4 px-8 flex items-center gap-3 shadow-xl shadow-emerald-200"
                >
                  {isSendingBulk ? <Loader2 className="animate-spin" /> : <Send size={20} />}
                  Send All Messages
                </button>
              </div>

              <div className="grid gap-6">
                <AnimatePresence mode="popLayout">
                  {filteredClients.map((client, index) => (
                    <motion.div
                      key={client.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ delay: index * 0.05 }}
                      className="p-8 rounded-[32px] border border-zinc-100 bg-zinc-50/50 hover:bg-white hover:shadow-xl hover:shadow-zinc-200/50 transition-all group"
                    >
                      <div className="flex items-start justify-between gap-6">
                        <div className="flex gap-6">
                          <div className="h-16 w-16 rounded-2xl bg-emerald-500 text-white flex items-center justify-center font-black text-xl shadow-lg shadow-emerald-100">
                            {client.name[0]}
                          </div>
                          <div className="space-y-1">
                            <h4 className="text-xl font-black text-zinc-900">{client.name}</h4>
                            <p className="text-sm font-bold text-zinc-400">{client.phone}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleSendMessageToClient(client, getPreparedMessage(client))}
                          className="h-12 w-12 rounded-2xl bg-white border border-zinc-200 text-zinc-400 hover:text-emerald-500 hover:border-emerald-500 transition-all flex items-center justify-center group-hover:scale-110"
                        >
                          <Send size={20} />
                        </button>
                      </div>
                      <div className="mt-6 p-6 rounded-2xl bg-white border border-zinc-100 italic text-zinc-600 font-bold text-sm leading-relaxed">
                        "{getPreparedMessage(client)}"
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </div>
        ) : selectedClient ? (
          <>
            <div className="flex items-center justify-between p-6 border-b border-zinc-100 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
              <div className="flex items-center gap-5">
                <button 
                  onClick={() => setShowChatOnMobile(false)}
                  className="lg:hidden h-12 w-12 flex items-center justify-center rounded-2xl hover:bg-zinc-100 text-zinc-400"
                >
                  <ChevronLeft size={24} />
                </button>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-200 font-black text-lg">
                  {selectedClient.name[0]}
                </div>
                <div>
                  <span className="font-black tracking-tight text-zinc-900 block leading-none text-lg">{selectedClient.name}</span>
                  <div className="flex items-center gap-1.5 mt-1">
                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                      {businessInfo?.whatsappConnected ? "WhatsApp Active" : "Online"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {hasPaidBooking && (
                  <button 
                    onClick={() => setShowInvoiceConfirm(true)}
                    className="btn-primary py-3 px-6 text-xs flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700"
                    title="Send Invoice"
                  >
                    <FileText size={18} /> Send Invoice
                  </button>
                )}
                <button 
                  onClick={handleOpenBookingModal}
                  className="btn-primary py-3 px-6 text-xs flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800"
                >
                  <Calendar size={18} /> Book
                </button>
                <button 
                  onClick={() => navigate("/quotes", { state: { clientId: selectedClient.id } })}
                  className="btn-primary py-3 px-6 text-xs flex items-center gap-2"
                >
                  <Plus size={18} /> Create Quote
                </button>
                
                <div className="w-px h-8 bg-zinc-100 mx-1" />
                
                <button 
                  onClick={() => handleArchiveClient(selectedClient.id!, selectedClient.status !== "archived")}
                  className="h-12 w-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center hover:bg-zinc-200 transition-all"
                  title={selectedClient.status === "archived" ? "Restore" : "Archive"}
                >
                  {selectedClient.status === "archived" ? <ArchiveRestore size={20} /> : <Archive size={20} />}
                </button>
                
                <button 
                  onClick={() => handleDeleteClient(selectedClient.id!)}
                  className="h-12 w-12 rounded-2xl bg-zinc-100 text-red-400 flex items-center justify-center hover:bg-red-50 transition-all"
                  title="Delete"
                >
                  <Trash2 size={20} />
                </button>

                <button className="h-12 w-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center hover:bg-zinc-200 transition-all">
                  <Info size={20} />
                </button>
              </div>
            </div>

            {businessInfo?.whatsappConnected ? (
              <>
                <div className="flex-1 overflow-y-auto p-8 space-y-8 bg-white/50 relative no-scrollbar">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex flex-col max-w-[85%] sm:max-w-[70%]",
                        msg.sender === "client" ? "self-start" : "self-end items-end"
                      )}
                    >
                      <div
                        className={cn(
                          "relative rounded-[28px] px-6 py-4 text-sm font-bold shadow-sm leading-relaxed",
                          msg.sender === "client" 
                            ? "bg-white text-zinc-900 rounded-tl-none border border-zinc-100" 
                            : "bg-emerald-500 text-white rounded-tr-none shadow-xl shadow-emerald-200"
                        )}
                      >
                        {msg.text}
                        <div className={cn(
                          "mt-2 flex items-center justify-between gap-1.5 text-[10px] font-black uppercase tracking-widest",
                          msg.sender === "client" ? "text-zinc-400" : "text-emerald-100"
                        )}>
                          <div className="flex items-center gap-1">
                            {msg.source === 'whatsapp' && <Smartphone size={10} />}
                            {msg.timestamp?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                          {msg.sender !== "client" && (
                            <span className="flex items-center gap-1"><Check size={12} /> Sent</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  <div ref={scrollRef} />
                </div>

                {/* Prepared Message for Follow Up */}
                {currentTab === "followup" && selectedClient && (
                  <div className="mx-8 mb-8 p-6 rounded-[32px] bg-zinc-900 text-white shadow-2xl animate-in slide-in-from-bottom-4">
                    <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400 mb-4">
                      <Sparkles size={16} /> Follow Up Message
                    </div>
                    <p className="text-sm font-bold leading-relaxed mb-6 opacity-90">
                      {`Hi ${selectedClient.name}, just following up on the quote I sent. Would you like to go ahead and book a time?`}
                    </p>
                    <button
                      onClick={() => handleSendMessage(`Hi ${selectedClient.name}, just following up on the quote I sent. Would you like to go ahead and book a time?`)}
                      className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                    >
                      <Send size={16} /> Send Follow Up
                    </button>
                  </div>
                )}

                {/* AI Panel — 3 tabs */}
                {showAiPanel && (
                  <div className="mx-4 mb-4 rounded-[24px] border border-emerald-100 overflow-hidden shadow-lg animate-in slide-in-from-bottom-4">
                    {/* Tab bar */}
                    <div className="flex bg-emerald-50 border-b border-emerald-100">
                      {(["suggest", "edit", "translate"] as const).map((t) => (
                        <button
                          key={t}
                          onClick={() => setAiPanelTab(t)}
                          className={cn(
                            "flex-1 py-2 text-[11px] font-black uppercase tracking-widest transition-colors",
                            aiPanelTab === t ? "text-emerald-600 border-b-2 border-emerald-500 bg-white" : "text-zinc-400"
                          )}
                        >
                          {t === "suggest" ? "AI Reply" : t === "edit" ? "Edit & Fix" : "Translate"}
                        </button>
                      ))}
                      <button onClick={() => setShowAiPanel(false)} className="px-3 text-zinc-400 hover:text-zinc-600 text-lg">✕</button>
                    </div>

                    {/* SUGGEST */}
                    {aiPanelTab === "suggest" && (
                      <div className="p-4 bg-white">
                        {isGenerating && <p className="text-sm text-emerald-600 font-semibold">Generating...</p>}
                        {aiSuggestion && !isGenerating && (
                          <>
                            <p className="text-sm text-zinc-700 leading-relaxed mb-3 italic">"{aiSuggestion}"</p>
                            <div className="flex gap-2 flex-wrap">
                              <button onClick={() => { handleSendMessage(aiSuggestion, "ai"); setShowAiPanel(false); setAiSuggestion(null); }} className="btn-primary px-4 py-2 text-xs flex items-center gap-1"><Send size={12} /> Send</button>
                              <button onClick={() => { setEditText(aiSuggestion); setAiPanelTab("edit"); }} className="btn-secondary px-4 py-2 text-xs">Edit first</button>
                              <button onClick={() => handleGenerateAi(messages[messages.length - 1]?.text || "")} className="btn-secondary px-4 py-2 text-xs flex items-center gap-1"><RefreshCw size={12} className={isGenerating ? "animate-spin" : ""} /> Rewrite</button>
                            </div>
                          </>
                        )}
                        {!aiSuggestion && !isGenerating && (
                          <button onClick={() => handleGenerateAi(messages[messages.length - 1]?.text || "")} className="btn-primary px-4 py-2 text-xs flex items-center gap-2"><Sparkles size={12} /> Generate reply</button>
                        )}
                      </div>
                    )}

                    {/* EDIT & FIX */}
                    {aiPanelTab === "edit" && (
                      <div className="p-4 bg-white">
                        <textarea
                          className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none resize-none mb-3"
                          rows={3}
                          placeholder="Type or paste your message here..."
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                        />
                        {isFixing && <p className="text-xs text-emerald-600 mb-2">Improving...</p>}
                        <div className="flex gap-2 flex-wrap">
                          <button onClick={() => { if (editText.trim()) { handleSendMessage(editText.trim()); setShowAiPanel(false); setEditText(""); } }} className="btn-primary px-4 py-2 text-xs flex items-center gap-1"><Send size={12} /> Send</button>
                          <button onClick={() => handleFixEdit("grammar")} disabled={isFixing} className="btn-secondary px-3 py-2 text-xs">Fix grammar</button>
                          <button onClick={() => handleFixEdit("professional")} disabled={isFixing} className="btn-secondary px-3 py-2 text-xs">Professional</button>
                          <button onClick={() => handleFixEdit("shorter")} disabled={isFixing} className="btn-secondary px-3 py-2 text-xs">Shorter</button>
                        </div>
                      </div>
                    )}

                    {/* TRANSLATE */}
                    {aiPanelTab === "translate" && (
                      <div className="p-4 bg-white">
                        <div className="flex gap-2 mb-3 overflow-x-auto pb-1">
                          {["Portuguese", "Spanish", "Chinese", "Italian", "French"].map((lang) => (
                            <button
                              key={lang}
                              onClick={() => { setTranslateLang(lang); setTranslateResult(""); }}
                              className={cn("px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border transition-colors", translateLang === lang ? "bg-zinc-900 text-white border-zinc-900" : "bg-white text-zinc-600 border-zinc-200")}
                            >
                              {lang === "Portuguese" ? "🇧🇷 PT" : lang === "Spanish" ? "🇪🇸 ES" : lang === "Chinese" ? "🇨🇳 ZH" : lang === "Italian" ? "🇮🇹 IT" : "🇫🇷 FR"}
                            </button>
                          ))}
                        </div>
                        <textarea
                          className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none resize-none mb-2"
                          rows={2}
                          placeholder={translateLang === "Portuguese" ? "Escreva em português..." : translateLang === "Spanish" ? "Escribe en español..." : translateLang === "Chinese" ? "用中文写..." : "Write here..."}
                          value={translateInput}
                          onChange={(e) => { setTranslateInput(e.target.value); setTranslateResult(""); }}
                        />
                        {isTranslating && <p className="text-xs text-emerald-600 mb-2">Translating...</p>}
                        {translateResult && !isTranslating && (
                          <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3 mb-3">
                            <p className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider mb-1">Translated to English</p>
                            <p className="text-sm text-zinc-700">{translateResult}</p>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <button onClick={handleTranslate} className="btn-primary px-4 py-2 text-xs">Translate</button>
                          {translateResult && (
                            <button onClick={() => { handleSendMessage(translateResult); setShowAiPanel(false); setTranslateInput(""); setTranslateResult(""); }} className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-4 py-2 rounded-full text-xs flex items-center gap-1"><Send size={12} /> Send translated</button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Quick Replies Bar */}
                {showQuickReplies && (
                  <div className="mx-4 mb-3 p-3 bg-white rounded-2xl border border-zinc-100 shadow-sm">
                    <p className="text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-2">Quick questions</p>
                    <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                      {[
                        { label: "Address", text: "What is your address?" },
                        { label: "Home?", text: "Will someone be home during the clean?" },
                        { label: "Key access", text: "Where is the key or how do we access the property?" },
                        { label: "Warnings", text: "Any warnings or notes before we enter the property?" },
                        { label: "Pets", text: "Do you have any pets we should be aware of?" },
                        { label: "Parking", text: "Is there parking available near the property?" },
                        { label: "Focus areas", text: "Are there any areas that need special attention?" },
                      ].map((q) => (
                        <button
                          key={q.label}
                          onClick={() => { handleSendMessage(q.text); setShowQuickReplies(false); }}
                          className="whitespace-nowrap px-3 py-1.5 bg-zinc-100 hover:bg-emerald-50 hover:text-emerald-700 rounded-full text-xs font-bold text-zinc-600 transition-colors flex-shrink-0"
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Input Area */}
                <div className="p-8 bg-white border-t border-zinc-100">
                  <div className="flex gap-3 items-center">
                    {/* Quick replies toggle */}
                    <button
                      onClick={() => { setShowQuickReplies(!showQuickReplies); setShowAiPanel(false); }}
                      className={cn("h-12 w-12 rounded-2xl flex items-center justify-center transition-colors flex-shrink-0", showQuickReplies ? "bg-emerald-100 text-emerald-600" : "bg-zinc-100 text-zinc-400 hover:text-zinc-600")}
                      title="Quick questions"
                    >
                      <AlertCircle size={20} />
                    </button>
                    <div className="flex-1 relative group">
                      <input
                        type="text"
                        placeholder="Type a message..."
                        className="w-full rounded-[24px] border border-zinc-200 bg-zinc-50/50 px-6 py-4 text-sm font-bold focus:border-emerald-500 focus:bg-white focus:outline-none transition-all"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSendMessage(newMessage)}
                      />
                    </div>
                    {/* AI panel toggle */}
                    <button
                      onClick={() => { setShowAiPanel(!showAiPanel); setShowQuickReplies(false); if (!showAiPanel && !aiSuggestion) handleGenerateAi(messages[messages.length - 1]?.text || ""); }}
                      className={cn("h-12 w-12 rounded-2xl flex items-center justify-center transition-colors flex-shrink-0", showAiPanel ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100")}
                      title="AI tools"
                    >
                      <Sparkles size={20} />
                    </button>
                    <button
                      onClick={() => handleSendMessage(newMessage)}
                      disabled={!newMessage.trim()}
                      className="h-12 w-12 flex items-center justify-center rounded-2xl bg-zinc-900 text-white hover:bg-emerald-500 disabled:opacity-50 transition-all flex-shrink-0"
                    >
                      <Send size={20} />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-6">
                <div className="h-24 w-24 bg-emerald-50 rounded-[32px] flex items-center justify-center text-emerald-500 shadow-inner">
                  <Smartphone size={48} />
                </div>
                <div className="max-w-xs space-y-2">
                  <h3 className="text-2xl font-black text-zinc-900 tracking-tight">WhatsApp Not Connected</h3>
                  <p className="text-zinc-500 font-medium">
                    Please connect your WhatsApp in Settings to view and respond to messages.
                  </p>
                </div>
                <button 
                  onClick={() => navigate("/settings")}
                  className="btn-primary px-8 py-4 rounded-2xl flex items-center gap-2"
                >
                  Go to Settings
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 p-12 text-center bg-white">
            <div className="h-32 w-32 bg-zinc-50 rounded-[48px] shadow-2xl shadow-zinc-100 flex items-center justify-center mb-8 animate-float">
              <MessageSquare size={56} className="text-emerald-500" />
            </div>
            <h3 className="text-2xl font-black text-zinc-900 tracking-tight">Your Inbox</h3>
            <p className="mt-3 text-lg font-medium text-zinc-500 max-w-sm leading-relaxed">
              Select a client from the list to start managing your conversations with AI assistance.
            </p>
            <div className="mt-10 grid grid-cols-2 gap-4 w-full max-w-md">
              <div className="p-6 rounded-[32px] bg-zinc-50 border border-zinc-100 text-center">
                <Sparkles className="mx-auto mb-3 text-emerald-500" size={24} />
                <p className="text-xs font-black uppercase tracking-widest text-zinc-900">AI Replies</p>
              </div>
              <div className="p-6 rounded-[32px] bg-zinc-50 border border-zinc-100 text-center">
                <Check className="mx-auto mb-3 text-emerald-500" size={24} />
                <p className="text-xs font-black uppercase tracking-widest text-zinc-900">Real-time</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Booking Modal */}
      {showBookingModal && selectedClient && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-900/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="glass-card w-full max-w-md rounded-[40px] p-10 space-y-8 animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-black text-zinc-900 tracking-tight">Schedule Job</h3>
                <p className="text-sm text-zinc-500 font-medium mt-1">Booking for {selectedClient.name}</p>
              </div>
              <button 
                onClick={() => setShowBookingModal(false)}
                className="h-12 w-12 flex items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 hover:bg-zinc-200 transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="space-y-6">
              {error && (
                <div className="p-4 rounded-2xl bg-red-50 text-red-600 text-xs font-bold flex items-center gap-2 border border-red-100">
                  <AlertCircle size={16} />
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Date</label>
                <div className="relative">
                  <Calendar className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                  <input 
                    type="date" 
                    className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all"
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2 relative">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Time</label>
                <div className="relative">
                  <Clock className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                  <input 
                    type="text" 
                    className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all"
                    placeholder="e.g. 10:30 AM"
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                    onFocus={() => setShowTimeSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowTimeSuggestions(false), 200)}
                  />
                </div>
                {showTimeSuggestions && (
                  <div className="absolute z-50 w-full mt-1 max-h-48 overflow-y-auto bg-white border border-zinc-100 rounded-2xl shadow-xl no-scrollbar">
                    {timeSuggestions.map((time) => (
                      <button
                        key={time}
                        className="w-full text-left px-6 py-3 text-sm font-bold text-zinc-600 hover:bg-emerald-50 hover:text-emerald-600 transition-all border-b border-zinc-50 last:border-0"
                        onClick={() => {
                          setBookingTime(time);
                          setShowTimeSuggestions(false);
                        }}
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Address</label>
                <div className="relative">
                  <MapPin className="absolute left-5 top-5 text-zinc-400" size={18} />
                  <textarea 
                    className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all min-h-[100px]"
                    placeholder="Confirm address..."
                    value={bookingAddress}
                    onChange={(e) => setBookingAddress(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Price</label>
                <div className="relative">
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400 font-bold">$</span>
                  <input 
                    type="number" 
                    className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-10 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all"
                    placeholder="0.00"
                    value={bookingPrice}
                    onChange={(e) => setBookingPrice(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Notes (Optional)</label>
                <textarea 
                  className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 px-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all min-h-[80px]"
                  placeholder="Any special instructions..."
                  value={bookingNotes}
                  onChange={(e) => setBookingNotes(e.target.value)}
                />
              </div>
            </div>

            <button 
              onClick={handleCreateBooking}
              disabled={isBooking}
              className="btn-primary w-full py-5 rounded-[24px] flex items-center justify-center gap-3 text-lg shadow-xl shadow-emerald-200 disabled:opacity-50"
            >
              {isBooking ? (
                <Loader2 size={24} className="animate-spin" />
              ) : (
                <Check size={24} />
              )}
              {isBooking ? "Saving..." : "Confirm Booking"}
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <div 
            className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            onClick={() => setShowDeleteConfirm(false)}
          />
          <div className="relative w-full max-w-md bg-white rounded-[40px] p-8 shadow-2xl space-y-8 animate-in fade-in zoom-in duration-300">
            {isCheckingBookings ? (
              <div className="flex flex-col items-center justify-center py-12 space-y-4">
                <Loader2 size={48} className="animate-spin text-emerald-500" />
                <p className="text-zinc-500 font-medium italic">Checking for scheduled jobs...</p>
              </div>
            ) : (
              <>
                <div className="h-20 w-20 bg-red-50 rounded-3xl flex items-center justify-center mx-auto text-red-500">
                  <Trash2 size={40} />
                </div>
                
                <div className="text-center space-y-2">
                  <h2 className="text-3xl font-black text-zinc-900 tracking-tight">
                    {futureBooking ? "Job Scheduled!" : "Delete Client?"}
                  </h2>
                  <p className="text-zinc-500 font-medium">
                    {futureBooking ? (
                      <>
                        You have a job scheduled for <span className="text-zinc-900 font-bold">{new Date(futureBooking.date).toLocaleDateString()}</span>. 
                        Are you sure you want to delete this conversation? The job will also be cancelled.
                      </>
                    ) : (
                      "This will permanently remove the client and all their messages. This action cannot be undone."
                    )}
                  </p>
                </div>

                <div className="flex gap-3">
                  <button 
                    onClick={() => setShowDeleteConfirm(false)}
                    className="flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-zinc-400 hover:bg-zinc-100 transition-all"
                  >
                    {futureBooking ? "No, Keep" : "Cancel"}
                  </button>
                  <button 
                    onClick={confirmDeleteClient}
                    className="flex-1 py-4 rounded-2xl bg-red-500 text-white font-black text-xs uppercase tracking-widest shadow-lg shadow-red-200 hover:scale-105 transition-all"
                  >
                    {futureBooking ? "Yes, Delete" : "Delete"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {/* Invoice Confirmation Modal */}
      {showInvoiceConfirm && paidBooking && selectedClient && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <div 
            className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            onClick={() => setShowInvoiceConfirm(false)}
          />
          <div className="relative w-full max-w-lg bg-white rounded-[40px] p-8 shadow-2xl space-y-8 animate-in fade-in zoom-in duration-300">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 bg-emerald-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-200">
                  <FileText size={28} />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-zinc-900 tracking-tight">Review Invoice</h2>
                  <p className="text-zinc-500 font-medium text-sm">Check details before sending to client.</p>
                </div>
              </div>
              <button 
                onClick={() => setShowInvoiceConfirm(false)}
                className="h-10 w-10 flex items-center justify-center rounded-xl bg-zinc-100 text-zinc-400 hover:bg-zinc-200"
              >
                <X size={20} />
              </button>
            </div>

            <div className="bg-zinc-50 rounded-3xl p-6 space-y-6 border border-zinc-100">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Client</p>
                  <p className="font-black text-zinc-900">{selectedClient.name}</p>
                </div>
                <div className="text-right space-y-1">
                  <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Date</p>
                  <p className="font-black text-zinc-900">{new Date(paidBooking.date).toLocaleDateString()}</p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Service</p>
                <p className="font-black text-zinc-900">{paidBooking.serviceType || "Cleaning Service"}</p>
              </div>

              <div className="pt-4 border-t border-zinc-200 flex justify-between items-end">
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Total Paid</p>
                  <p className="text-3xl font-black text-emerald-600 tracking-tight">${(paidBooking.price || 0).toFixed(2)}</p>
                </div>
                <div className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest">
                  Paid
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-4">
              <div className="flex gap-3">
                <button 
                  onClick={handlePreviewInvoice}
                  className="flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition-all flex items-center justify-center gap-2"
                >
                  <FileText size={16} /> Preview PDF
                </button>
                <button 
                  onClick={handleSendInvoice}
                  className="flex-1 py-4 rounded-2xl bg-zinc-900 text-white font-black text-xs uppercase tracking-widest shadow-lg shadow-zinc-200 hover:scale-105 transition-all flex items-center justify-center gap-2"
                >
                  <Send size={16} /> Send to Client
                </button>
              </div>
              <button 
                onClick={() => setShowInvoiceConfirm(false)}
                className="w-full py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-zinc-400 hover:bg-zinc-100 transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
