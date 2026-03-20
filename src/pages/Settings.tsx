import React, { useState, useEffect } from "react";
import { auth, db } from "../firebase";
import { doc, getDoc, updateDoc, setDoc } from "firebase/firestore";
import { 
  Settings as SettingsIcon, 
  MessageSquare, 
  Shield, 
  Bell, 
  Smartphone, 
  Check, 
  QrCode, 
  X, 
  Loader2,
  Phone,
  DollarSign,
  Plus,
  Trash2,
  ArrowUpRight
} from "lucide-react";
import { Business } from "../types";
import { cn } from "../lib/utils";
import QRCode from "qrcode";

export default function Settings() {
  const [activeTab, setActiveTab] = useState("Business");
  const [business, setBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connectMethod, setConnectMethod] = useState<"qr" | "sms" | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [smsNumber, setSmsNumber] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [step, setStep] = useState(1);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsMobile(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    if (!auth.currentUser) return;
    getDoc(doc(db, "businesses", auth.currentUser.uid)).then(snap => {
      if (snap.exists()) {
        const data = snap.data() as Business;
        // Initialize defaults if missing
        if (!data.aiSettings) {
          data.aiSettings = {
            personality: "Helpful assistant for a cleaning business",
            autoReply: false,
            tone: "professional"
          };
        }
        if (!data.notificationSettings) {
          data.notificationSettings = {
            email: true,
            push: true,
            whatsapp: true
          };
        }
        if (!data.securitySettings) {
          data.securitySettings = {
            twoFactor: false
          };
        }
        if (!data.services) {
          data.services = [];
        }
        setBusiness(data);
      }
      setLoading(false);
    });
  }, []);

  const handleSave = async () => {
    if (!auth.currentUser || !business) return;
    try {
      await updateDoc(doc(db, "businesses", auth.currentUser.uid), { ...business });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  const generateQR = async () => {
    setIsConnecting(true);
    setConnectMethod("qr");
    try {
      const url = await QRCode.toDataURL("https://wa.me/qr/CLEANFLOW_DEMO_" + Date.now());
      setQrCodeUrl(url);
      
      setTimeout(async () => {
        if (auth.currentUser) {
          const businessRef = doc(db, "businesses", auth.currentUser.uid);
          const businessSnap = await getDoc(businessRef);
          
          const updatedData = { 
            whatsappConnected: true, 
            connectionStatus: "connected" as const,
            whatsappNumber: "+61 400 000 000",
            userId: auth.currentUser.uid,
            name: business?.name || "My Cleaning Business"
          };

          if (businessSnap.exists()) {
            await updateDoc(businessRef, updatedData);
          } else {
            await setDoc(businessRef, updatedData);
          }
          
          setBusiness(updatedData as Business);
          setIsConnecting(false);
          setShowConnectModal(false);
        }
      }, 3000);
    } catch (err) {
      console.error(err);
      setIsConnecting(false);
    }
  };

  const handleSmsSubmit = () => {
    setStep(2);
  };

  const handleVerifySms = async () => {
    setIsConnecting(true);
    setTimeout(async () => {
      if (auth.currentUser) {
        const businessRef = doc(db, "businesses", auth.currentUser.uid);
        const businessSnap = await getDoc(businessRef);
        
        const updatedData = { 
          whatsappConnected: true, 
          connectionStatus: "connected" as const,
          whatsappNumber: smsNumber || "+61 400 123 456",
          userId: auth.currentUser.uid,
          name: business?.name || "My Cleaning Business"
        };

        if (businessSnap.exists()) {
          await updateDoc(businessRef, updatedData);
        } else {
          await setDoc(businessRef, updatedData);
        }

        setBusiness(updatedData as Business);
        setIsConnecting(false);
        setShowConnectModal(false);
      }
    }, 2000);
  };

  const handleWhatsAppAppLink = () => {
    if (!smsNumber) {
      setConnectMethod("sms");
      setStep(1);
      return;
    }

    setIsConnecting(true);
    setConnectMethod("qr"); // Reuse QR view for "Syncing" state
    
    // Open WhatsApp with a pre-filled message
    const message = encodeURIComponent("Hello CleanFlow! I want to connect my WhatsApp business account (" + smsNumber + "). Code: " + Math.floor(100000 + Math.random() * 900000));
    window.open(`https://wa.me/61400000000?text=${message}`, "_blank");

    // Simulate connection after return
    setTimeout(async () => {
      if (auth.currentUser) {
        const businessRef = doc(db, "businesses", auth.currentUser.uid);
        const businessSnap = await getDoc(businessRef);
        
        const updatedData = { 
          ...business,
          whatsappConnected: true, 
          connectionStatus: "connected" as const,
          whatsappNumber: smsNumber,
          userId: auth.currentUser.uid,
        };

        if (businessSnap.exists()) {
          await updateDoc(businessRef, updatedData);
        } else {
          await setDoc(businessRef, updatedData);
        }
        
        setBusiness(updatedData as Business);
        setIsConnecting(false);
        setShowConnectModal(false);
      }
    }, 4000);
  };

  if (loading) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-zinc-900">Settings</h1>
          <p className="text-zinc-500 font-medium">Manage your business profile and AI preferences.</p>
        </div>
        {saved && (
          <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 px-4 py-2 rounded-2xl font-bold text-sm animate-float">
            <Check size={16} /> All changes saved
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
        {/* Navigation */}
        <div className="lg:col-span-1">
          <div className="glass-card p-4 rounded-[32px] space-y-2">
            <SettingsTab 
              icon={SettingsIcon} 
              label="Business" 
              active={activeTab === "Business"} 
              onClick={() => setActiveTab("Business")}
            />
            <SettingsTab 
              icon={MessageSquare} 
              label="AI Assistant" 
              active={activeTab === "AI"} 
              onClick={() => setActiveTab("AI")}
            />
            <SettingsTab 
              icon={DollarSign} 
              label="Services & Pricing" 
              active={activeTab === "Pricing"} 
              onClick={() => setActiveTab("Pricing")}
            />
            <SettingsTab 
              icon={Smartphone} 
              label="SMS" 
              active={activeTab === "SMS"} 
              onClick={() => setActiveTab("SMS")}
            />
            <SettingsTab 
              icon={Shield} 
              label="Security" 
              active={activeTab === "Security"} 
              onClick={() => setActiveTab("Security")}
            />
            <SettingsTab 
              icon={Bell} 
              label="Notifications" 
              active={activeTab === "Notifications"} 
              onClick={() => setActiveTab("Notifications")}
            />
          </div>
        </div>

        {/* Content */}
        <div className="lg:col-span-3 space-y-6">
          <div className="glass-card p-8 rounded-[32px] space-y-8">
            {activeTab === "Business" && (
              <div className="space-y-8">
                <div>
                  <h3 className="text-xl font-black text-zinc-900 tracking-tight mb-1">Business Profile</h3>
                  <p className="text-sm text-zinc-500 font-medium">Basic information about your cleaning business.</p>
                </div>
                
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div className="col-span-2 space-y-4">
                    <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">Business Logo URL</label>
                    <div className="flex items-center gap-4">
                      <div className="h-20 w-20 rounded-2xl bg-zinc-100 border border-zinc-200 flex items-center justify-center overflow-hidden">
                        {business?.logoUrl ? (
                          <img src={business.logoUrl} alt="Logo" className="h-full w-full object-cover" />
                        ) : (
                          <Plus className="text-zinc-400" />
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder="https://example.com/logo.png"
                        className="flex-1 rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                        value={business?.logoUrl || ""}
                        onChange={(e) => setBusiness(prev => prev ? { ...prev, logoUrl: e.target.value } : null)}
                      />
                    </div>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">Business Name</label>
                    <input
                      type="text"
                      className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                      value={business?.name}
                      onChange={(e) => setBusiness(prev => prev ? { ...prev, name: e.target.value } : null)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">Primary Service</label>
                    <input
                      type="text"
                      className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                      value={business?.serviceType}
                      onChange={(e) => setBusiness(prev => prev ? { ...prev, serviceType: e.target.value } : null)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">Working Hours</label>
                    <input
                      type="text"
                      className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                      value={business?.workingHours}
                      onChange={(e) => setBusiness(prev => prev ? { ...prev, workingHours: e.target.value } : null)}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">Business Address</label>
                    <textarea
                      rows={2}
                      className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                      value={business?.address || ""}
                      onChange={(e) => setBusiness(prev => prev ? { ...prev, address: e.target.value } : null)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">Business Phone</label>
                    <input
                      type="text"
                      className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                      value={business?.phone || ""}
                      onChange={(e) => setBusiness(prev => prev ? { ...prev, phone: e.target.value } : null)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">Business Email</label>
                    <input
                      type="email"
                      className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                      value={business?.email || ""}
                      onChange={(e) => setBusiness(prev => prev ? { ...prev, email: e.target.value } : null)}
                    />
                  </div>
                  <div className="pt-4 col-span-2 border-t border-zinc-100">
                    <h4 className="text-sm font-black text-zinc-900 uppercase tracking-widest mb-4">Tax Information (GST)</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">GST/ABN Number</label>
                        <input
                          type="text"
                          className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                          value={business?.gstNumber || ""}
                          onChange={(e) => setBusiness(prev => prev ? { ...prev, gstNumber: e.target.value } : null)}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">GST Rate (%)</label>
                        <input
                          type="number"
                          className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                          value={business?.gstRate || 0}
                          onChange={(e) => setBusiness(prev => prev ? { ...prev, gstRate: parseFloat(e.target.value) || 0 } : null)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "AI" && (
              <div className="space-y-8">
                <div>
                  <h3 className="text-xl font-black text-zinc-900 tracking-tight mb-1">AI Assistant</h3>
                  <p className="text-sm text-zinc-500 font-medium">Configure how your AI assistant interacts with clients.</p>
                </div>

                {/* AI Provider selector */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-3">AI Provider</label>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { id: "gemini", label: "Google Gemini", desc: "Fast & free tier" },
                      { id: "claude", label: "Anthropic Claude", desc: "Best quality" },
                    ].map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setBusiness(prev => prev ? { ...prev, aiSettings: { ...prev.aiSettings!, provider: p.id as any } } : null)}
                        className={cn(
                          "p-4 rounded-2xl border-2 text-left transition-all",
                          (business?.aiSettings as any)?.provider === p.id || (!((business?.aiSettings as any)?.provider) && p.id === "gemini")
                            ? "border-emerald-500 bg-emerald-50"
                            : "border-zinc-100 hover:border-zinc-200"
                        )}
                      >
                        <div className="font-black text-zinc-900 text-sm">{p.label}</div>
                        <div className="text-xs text-zinc-400 mt-0.5">{p.desc}</div>
                        {((business?.aiSettings as any)?.provider === p.id || (!((business?.aiSettings as any)?.provider) && p.id === "gemini")) && (
                          <div className="text-xs font-black text-emerald-600 mt-1 uppercase tracking-widest">Active</div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">Assistant Personality</label>
                    <textarea
                      rows={4}
                      className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                      placeholder="e.g. You are a friendly, professional assistant for a high-end cleaning service..."
                      value={business?.aiSettings?.personality}
                      onChange={(e) => setBusiness(prev => prev ? {
                        ...prev,
                        aiSettings: { ...prev.aiSettings!, personality: e.target.value }
                      } : null)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">Tone of Voice</label>
                      <select
                        className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                        value={business?.aiSettings?.tone}
                        onChange={(e) => setBusiness(prev => prev ? {
                          ...prev,
                          aiSettings: { ...prev.aiSettings!, tone: e.target.value as any }
                        } : null)}
                      >
                        <option value="professional">Professional & Direct</option>
                        <option value="friendly">Warm & Friendly</option>
                        <option value="casual">Casual & Relaxed</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-50 border border-zinc-100">
                      <div>
                        <p className="font-bold text-zinc-900">Auto-Reply</p>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Beta Feature</p>
                      </div>
                      <button
                        onClick={() => setBusiness(prev => prev ? {
                          ...prev,
                          aiSettings: { ...prev.aiSettings!, autoReply: !prev.aiSettings?.autoReply }
                        } : null)}
                        className={cn(
                          "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                          business?.aiSettings?.autoReply ? "bg-emerald-500" : "bg-zinc-200"
                        )}
                      >
                        <span className={cn(
                          "inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm",
                          business?.aiSettings?.autoReply ? "translate-x-6" : "translate-x-1"
                        )} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "Pricing" && (
              <div className="space-y-8">
                <div>
                  <h3 className="text-xl font-black text-zinc-900 tracking-tight mb-1">Services & Pricing</h3>
                  <p className="text-sm text-zinc-500 font-medium">Define your services and their costs for the AI to use.</p>
                </div>

                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-100">
                        <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-zinc-400 pl-4">Service Name</th>
                        <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-zinc-400 px-4 w-32">Price</th>
                        <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-zinc-400 px-4">Description</th>
                        <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-zinc-400 pr-4 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-50">
                      {business?.services?.map((service, index) => (
                        <tr key={index} className="group hover:bg-zinc-50/50 transition-colors">
                          <td className="py-3 pl-4">
                            <input
                              type="text"
                              placeholder="e.g. Deep Cleaning"
                              className="w-full bg-transparent border-none p-0 text-sm font-bold text-zinc-900 focus:ring-0 placeholder:text-zinc-300"
                              value={service.name}
                              onChange={(e) => {
                                const newServices = [...(business.services || [])];
                                newServices[index].name = e.target.value;
                                setBusiness({ ...business, services: newServices });
                              }}
                            />
                          </td>
                          <td className="py-3 px-4">
                            <div className="relative">
                              <span className="absolute left-0 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-xs">$</span>
                              <input
                                type="number"
                                placeholder="0.00"
                                className="w-full bg-transparent border-none pl-3 p-0 text-sm font-black text-zinc-900 focus:ring-0 placeholder:text-zinc-300"
                                value={service.price}
                                onChange={(e) => {
                                  const newServices = [...(business.services || [])];
                                  newServices[index].price = parseFloat(e.target.value) || 0;
                                  setBusiness({ ...business, services: newServices });
                                }}
                              />
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              placeholder="Optional info..."
                              className="w-full bg-transparent border-none p-0 text-xs font-medium text-zinc-500 focus:ring-0 placeholder:text-zinc-300"
                              value={service.description || ""}
                              onChange={(e) => {
                                const newServices = [...(business.services || [])];
                                newServices[index].description = e.target.value;
                                setBusiness({ ...business, services: newServices });
                              }}
                            />
                          </td>
                          <td className="py-3 pr-4 text-right">
                            <button
                              onClick={() => {
                                const newServices = business.services?.filter((_, i) => i !== index);
                                setBusiness({ ...business, services: newServices });
                              }}
                              className="text-zinc-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <button
                  onClick={() => {
                    const newServices = [...(business?.services || []), { name: "", price: 0, description: "" }];
                    setBusiness(prev => prev ? { ...prev, services: newServices } : null);
                  }}
                  className="w-full py-4 rounded-2xl border-2 border-dashed border-zinc-100 text-zinc-400 font-black text-[10px] uppercase tracking-widest hover:border-emerald-500 hover:text-emerald-500 transition-all flex items-center justify-center gap-2"
                >
                  <Plus size={14} /> Add Service
                </button>
              </div>
            )}

            {activeTab === "SMS" && (
              <SmsSetupTab business={business} setBusiness={setBusiness} />
            )}

            {activeTab === "Security" && (
              <div className="space-y-8">
                <div>
                  <h3 className="text-xl font-black text-zinc-900 tracking-tight mb-1">AI Security & Privacy</h3>
                  <p className="text-sm text-zinc-500 font-medium">Protect your business data with AI-driven security monitoring.</p>
                </div>

                <div className="space-y-4">
                  <NotificationToggle 
                    label="AI Fraud Detection" 
                    description="Automatically flag suspicious messages or potential spam from new clients."
                    active={business?.securitySettings?.fraudDetection || false}
                    onChange={() => setBusiness(prev => prev ? { 
                      ...prev, 
                      securitySettings: { ...prev.securitySettings!, fraudDetection: !prev.securitySettings?.fraudDetection } 
                    } : null)}
                  />

                  <NotificationToggle 
                    label="Two-Factor Authentication" 
                    description="Add an extra layer of security by requiring a code from your phone."
                    active={business?.securitySettings?.twoFactor || false}
                    onChange={() => setBusiness(prev => prev ? { 
                      ...prev, 
                      securitySettings: { ...prev.securitySettings!, twoFactor: !prev.securitySettings?.twoFactor } 
                    } : null)}
                  />
                  
                  <div className="p-8 rounded-[32px] bg-zinc-50 border border-zinc-100 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-zinc-900 tracking-tight uppercase text-xs tracking-[0.2em]">Security Log</h4>
                      <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-2 py-1 rounded-lg">Live</span>
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs font-bold p-3 bg-white rounded-xl border border-zinc-100">
                        <span className="text-zinc-500">Successful login from Perth, AU</span>
                        <span className="text-zinc-400">2 mins ago</span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-bold p-3 bg-white rounded-xl border border-zinc-100">
                        <span className="text-zinc-500">AI blocked suspicious message</span>
                        <span className="text-emerald-500">1 hour ago</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "Notifications" && (
              <div className="space-y-8">
                <div>
                  <h3 className="text-xl font-black text-zinc-900 tracking-tight mb-1">Notifications</h3>
                  <p className="text-sm text-zinc-500 font-medium">Choose how and when you want to be notified.</p>
                </div>

                <div className="space-y-4">
                  <NotificationToggle 
                    label="Email Reports" 
                    description="Weekly summaries of your business performance and AI activity."
                    active={business?.notificationSettings?.email || false}
                    onChange={() => setBusiness(prev => prev ? { 
                      ...prev, 
                      notificationSettings: { ...prev.notificationSettings!, email: !prev.notificationSettings?.email } 
                    } : null)}
                  />
                  <NotificationToggle 
                    label="Mobile Push" 
                    description="Instant alerts for new messages and high-priority quotes."
                    active={business?.notificationSettings?.push || false}
                    onChange={() => setBusiness(prev => prev ? { 
                      ...prev, 
                      notificationSettings: { ...prev.notificationSettings!, push: !prev.notificationSettings?.push } 
                    } : null)}
                  />
                  <NotificationToggle 
                    label="WhatsApp Alerts" 
                    description="Get important system notifications directly in your WhatsApp."
                    active={business?.notificationSettings?.whatsapp || false}
                    onChange={() => setBusiness(prev => prev ? { 
                      ...prev, 
                      notificationSettings: { ...prev.notificationSettings!, whatsapp: !prev.notificationSettings?.whatsapp } 
                    } : null)}
                  />

                  <div className="pt-4">
                    <button 
                      onClick={() => {
                        alert("Test notification sent!");
                      }}
                      className="w-full py-4 rounded-2xl border-2 border-dashed border-zinc-200 text-zinc-400 font-black text-xs uppercase tracking-[0.2em] hover:border-emerald-500 hover:text-emerald-500 transition-all"
                    >
                      Send Test Notification
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-8 border-t border-zinc-100">
              <button
                onClick={handleSave}
                className="btn-primary px-12 py-4 flex items-center gap-2"
              >
                {saved ? <><Check size={20} /> Changes Saved</> : "Save Settings"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Connection Modal */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/60 p-4 backdrop-blur-md">
          <div className="w-full max-w-md glass-card p-8 rounded-[40px] shadow-2xl relative animate-float">
            <button 
              onClick={() => setShowConnectModal(false)}
              className="absolute right-6 top-6 h-10 w-10 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-400 hover:text-zinc-900 transition-all"
            >
              <X size={20} />
            </button>

            {!connectMethod ? (
              <div className="space-y-8 text-center">
                <div className="h-20 w-20 bg-emerald-100 text-emerald-600 rounded-3xl mx-auto flex items-center justify-center">
                  <Smartphone size={40} />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-zinc-900 tracking-tight">Connect WhatsApp</h2>
                  <p className="text-sm text-zinc-500 font-medium mt-2">Choose your preferred connection method.</p>
                </div>
                
                <div className="grid grid-cols-1 gap-4">
                  {isMobile && (
                    <button
                      onClick={handleWhatsAppAppLink}
                      className="flex items-center justify-between rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-5 hover:bg-emerald-100 transition-all group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-lg shadow-emerald-200">
                          <Smartphone size={24} />
                        </div>
                        <div className="text-left">
                          <p className="font-black text-zinc-900">WhatsApp App</p>
                          <p className="text-xs text-emerald-600 font-bold">Recommended for Mobile</p>
                        </div>
                      </div>
                      <ArrowUpRight size={20} className="text-emerald-500" />
                    </button>
                  )}

                  <button
                    onClick={generateQR}
                    className="flex items-center justify-between rounded-2xl border border-zinc-200 p-5 hover:border-emerald-500 hover:bg-emerald-50/30 transition-all group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-zinc-900 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                        <QrCode size={24} />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-zinc-900">QR Code</p>
                        <p className="text-xs text-zinc-500 font-medium">Instant sync with phone</p>
                      </div>
                    </div>
                    <Check size={16} className="text-zinc-200 group-hover:text-emerald-500" />
                  </button>

                  <button
                    onClick={() => setConnectMethod("sms")}
                    className="flex items-center justify-between rounded-2xl border border-zinc-200 p-5 hover:border-emerald-500 hover:bg-emerald-50/30 transition-all group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-zinc-900 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                        <Phone size={24} />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-zinc-900">Phone Number</p>
                        <p className="text-xs text-zinc-500 font-medium">Verify via SMS code</p>
                      </div>
                    </div>
                    <Check size={16} className="text-zinc-200 group-hover:text-emerald-500" />
                  </button>
                </div>
              </div>
            ) : connectMethod === "qr" ? (
              <div className="space-y-8 text-center">
                <div>
                  <h2 className="text-2xl font-black text-zinc-900 tracking-tight">Scan QR Code</h2>
                  <p className="text-sm text-zinc-500 font-medium mt-2">Open WhatsApp Settings &gt; Linked Devices</p>
                </div>
                
                <div className="mx-auto flex h-72 w-72 items-center justify-center rounded-[32px] border-2 border-dashed border-emerald-200 bg-emerald-50/30 p-6 relative">
                  {qrCodeUrl ? (
                    <div className="relative w-full h-full">
                      <img src={qrCodeUrl} alt="WhatsApp QR Code" className="h-full w-full rounded-2xl shadow-sm" />
                      {isConnecting && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 backdrop-blur-sm rounded-2xl">
                          <Loader2 className="h-10 w-10 animate-spin text-emerald-500" />
                          <p className="mt-3 text-sm font-black text-zinc-900">Syncing...</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <Loader2 className="h-10 w-10 animate-spin text-emerald-300" />
                  )}
                </div>

                <button
                  onClick={() => setConnectMethod(null)}
                  className="text-sm font-bold text-zinc-400 hover:text-zinc-900 transition-colors"
                >
                  Cancel and go back
                </button>
              </div>
            ) : (
              <div className="space-y-8">
                <div className="text-center">
                  <h2 className="text-2xl font-black text-zinc-900 tracking-tight">Verify Number</h2>
                  <p className="text-sm text-zinc-500 font-medium mt-2">
                    {step === 1 ? "Enter your WhatsApp number" : `Code sent to ${smsNumber}`}
                  </p>
                </div>
                
                {step === 1 ? (
                  <div className="space-y-6">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">Phone Number</label>
                      <input
                        type="tel"
                        placeholder="+61 400 000 000"
                        className="w-full rounded-2xl border border-zinc-200 px-4 py-3 focus:border-emerald-500 focus:outline-none transition-all font-medium text-lg"
                        value={smsNumber}
                        onChange={(e) => setSmsNumber(e.target.value)}
                      />
                    </div>
                    <button
                      onClick={handleSmsSubmit}
                      disabled={!smsNumber}
                      className="btn-primary w-full py-4 text-lg"
                    >
                      Send Verification Code
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2 text-center">6-Digit Code</label>
                      <input
                        type="text"
                        maxLength={6}
                        placeholder="000 000"
                        className="w-full rounded-2xl border border-zinc-200 px-4 py-4 text-center text-3xl font-black tracking-[0.5em] focus:border-emerald-500 focus:outline-none transition-all"
                        value={verificationCode}
                        onChange={(e) => setVerificationCode(e.target.value)}
                      />
                      <p className="text-center mt-4 text-xs font-bold text-emerald-600 bg-emerald-50 py-2 rounded-xl">
                        Demo Mode: Use code <span className="underline">123456</span>
                      </p>
                    </div>
                    <button
                      onClick={handleVerifySms}
                      disabled={verificationCode.length < 6 || isConnecting}
                      className="btn-primary w-full py-4 text-lg flex items-center justify-center gap-3"
                    >
                      {isConnecting ? <Loader2 className="h-6 w-6 animate-spin" /> : "Verify & Connect"}
                    </button>
                    <button
                      onClick={() => setStep(1)}
                      className="w-full text-sm font-bold text-zinc-400 hover:text-zinc-900 text-center"
                    >
                      Didn't get a code? Resend
                    </button>
                  </div>
                )}
                
                <div className="text-center">
                  <button
                    onClick={() => {
                      setConnectMethod(null);
                      setStep(1);
                    }}
                    className="text-sm font-bold text-zinc-400 hover:text-zinc-900 transition-colors"
                  >
                    Go Back
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SettingsTab({ icon: Icon, label, active, onClick }: any) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm font-bold transition-all whitespace-nowrap lg:w-full",
        active 
          ? "bg-emerald-500 text-white shadow-lg shadow-emerald-200 translate-x-1" 
          : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
      )}
    >
      <Icon size={20} />
      {label}
    </button>
  );
}



// ── SMS Setup Tab ────────────────────────────────────────────────
function SmsSetupTab({ business, setBusiness }: { business: Business | null, setBusiness: any }) {
  const [step, setStep] = useState<"idle" | "credentials" | "connecting" | "done">(
    business?.smsConnected ? "done" : "idle"
  );
  const [accountSid, setAccountSid]     = useState("");
  const [authToken, setAuthToken]       = useState("");
  const [phoneNumSid, setPhoneNumSid]   = useState("");
  const [appUrl, setAppUrl]             = useState("");
  const [error, setError]               = useState("");
  const [loading, setLoading]           = useState(false);

  const handleConnect = async () => {
    if (!accountSid || !authToken || !phoneNumSid || !appUrl) {
      setError("Please fill in all fields.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/sms/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId:       auth.currentUser?.uid,
          phoneNumberSid: phoneNumSid,
          appUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // Save to Firestore
      if (auth.currentUser) {
        await updateDoc(doc(db, "businesses", auth.currentUser.uid), {
          smsConnected: true,
          smsNumber:    data.phone,
          smsPhoneNumSid: phoneNumSid,
        });
        setBusiness((prev: any) => prev ? { ...prev, smsConnected: true, smsNumber: data.phone } : null);
      }
      setStep("done");
    } catch (err: any) {
      setError(err.message || "Connection failed. Check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!auth.currentUser) return;
    await updateDoc(doc(db, "businesses", auth.currentUser.uid), {
      smsConnected: false, smsNumber: "", smsPhoneNumSid: "",
    });
    setBusiness((prev: any) => prev ? { ...prev, smsConnected: false, smsNumber: "" } : null);
    setStep("idle");
  };

  // ── DONE state ───────────────────────────────────────────────
  if (step === "done" || business?.smsConnected) {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-xl font-black text-zinc-900 tracking-tight mb-1">SMS Connected</h3>
          <p className="text-sm text-zinc-500 font-medium">Clients can now send you SMS and you can reply from the Inbox.</p>
        </div>
        <div className="rounded-[28px] p-8 bg-emerald-50 border-2 border-emerald-100 flex flex-col md:flex-row items-center gap-6">
          <div className="h-16 w-16 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-200">
            <Smartphone size={28} />
          </div>
          <div className="flex-1 text-center md:text-left">
            <p className="text-lg font-black text-zinc-900">Active</p>
            <p className="text-zinc-500 font-medium">SMS number: <span className="font-black text-zinc-900">{business?.smsNumber}</span></p>
            <p className="text-sm text-zinc-400 mt-1">Messages from clients appear instantly in your Inbox.</p>
          </div>
          <button onClick={handleDisconnect} className="btn-secondary text-red-500 border-red-200 hover:bg-red-50">
            Disconnect
          </button>
        </div>
        <div className="p-6 rounded-[24px] bg-zinc-900 text-white">
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-2">Twilio webhook URL</p>
          <div className="flex items-center gap-3">
            <code className="flex-1 text-sm font-mono text-emerald-400 break-all">
              {`${window.location.origin}/api/sms/webhook`}
            </code>
            <button
              onClick={() => navigator.clipboard.writeText(`${window.location.origin}/api/sms/webhook`)}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-zinc-700 hover:bg-emerald-600 text-xs font-bold transition-colors"
            >
              Copy
            </button>
          </div>
          <p className="text-xs text-zinc-500 mt-2">This is auto-configured when you connect. Keep it handy for reference.</p>
        </div>
      </div>
    );
  }

  // ── IDLE / CREDENTIALS state ──────────────────────────────────
  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-xl font-black text-zinc-900 tracking-tight mb-1">SMS Setup</h3>
        <p className="text-sm text-zinc-500 font-medium">
          Connect via Twilio — free trial includes $15 credit (~1000 SMS).
        </p>
      </div>

      {/* Step-by-step guide */}
      <div className="space-y-4">
        {[
          { n: 1, title: "Create a free Twilio account", desc: "Go to twilio.com → Sign up free. No credit card needed for trial.", link: "https://www.twilio.com/try-twilio" },
          { n: 2, title: "Get a phone number", desc: "In Twilio Console → Phone Numbers → Manage → Buy a number. Search Australia (+61) or US (+1). Trial numbers are free." },
          { n: 3, title: "Copy your credentials", desc: "On the Twilio Console homepage you'll see Account SID and Auth Token. Copy both." },
          { n: 4, title: "Copy the Phone Number SID", desc: "Go to Phone Numbers → Active Numbers → click your number → copy the SID (starts with PN...)." },
        ].map(s => (
          <div key={s.n} className="flex gap-4 p-5 rounded-[20px] bg-zinc-50 border border-zinc-100">
            <div className="w-8 h-8 rounded-full bg-zinc-900 text-white flex items-center justify-center text-sm font-black flex-shrink-0">{s.n}</div>
            <div>
              <p className="font-black text-zinc-900">{s.title}</p>
              <p className="text-sm text-zinc-500 font-medium mt-0.5">{s.desc}</p>
              {s.link && (
                <a href={s.link} target="_blank" rel="noopener noreferrer" className="text-sm text-emerald-600 font-bold mt-1 inline-flex items-center gap-1 hover:text-emerald-700">
                  Open Twilio <ArrowUpRight size={12} />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      {step === "idle" && (
        <button onClick={() => setStep("credentials")} className="btn-primary w-full">
          I have my Twilio credentials →
        </button>
      )}

      {step === "credentials" && (
        <div className="space-y-4 p-6 rounded-[28px] bg-zinc-50 border border-zinc-100">
          <h4 className="font-black text-zinc-900">Enter your credentials</h4>

          <div>
            <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Account SID</label>
            <input
              value={accountSid} onChange={e => setAccountSid(e.target.value)}
              placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm font-mono focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Auth Token</label>
            <input
              type="password" value={authToken} onChange={e => setAuthToken(e.target.value)}
              placeholder="••••••••••••••••••••••••••••••••"
              className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm font-mono focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Phone Number SID</label>
            <input
              value={phoneNumSid} onChange={e => setPhoneNumSid(e.target.value)}
              placeholder="PNxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm font-mono focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Your app's public URL</label>
            <input
              value={appUrl} onChange={e => setAppUrl(e.target.value)}
              placeholder="https://your-domain.com  (or ngrok URL in dev)"
              className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <p className="mt-1 text-xs text-zinc-400">In development, use <code className="bg-zinc-100 px-1 rounded">ngrok http 3000</code> to get a public URL.</p>
          </div>

          {error && <p className="text-sm text-red-500 font-medium">{error}</p>}

          <div className="flex gap-3">
            <button onClick={handleConnect} disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {loading ? <><Loader2 size={16} className="animate-spin" /> Connecting...</> : "Connect SMS"}
            </button>
            <button onClick={() => setStep("idle")} className="btn-secondary px-6">Back</button>
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationToggle({ label, description, active, onChange }: any) {
  return (
    <div className="flex items-center justify-between p-6 rounded-[24px] bg-white border border-zinc-100 hover:border-emerald-100 transition-all">
      <div className="pr-8">
        <p className="font-bold text-zinc-900">{label}</p>
        <p className="text-xs text-zinc-500 font-medium mt-1 leading-relaxed">{description}</p>
      </div>
      <button
        onClick={onChange}
        className={cn(
          "relative inline-flex h-7 w-12 items-center rounded-full transition-colors shrink-0",
          active ? "bg-emerald-500" : "bg-zinc-200"
        )}
      >
        <span className={cn(
          "inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow-sm",
          active ? "translate-x-6" : "translate-x-1"
        )} />
      </button>
    </div>
  );
}

