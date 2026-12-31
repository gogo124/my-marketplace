import type { SiteLocale } from "@/lib/i18n";
export const translate = (lang: SiteLocale) => (ar: string, fr: string, en: string) =>
  lang === "ar" ? ar : lang === "fr" ? fr : en;
export function terms(lang: SiteLocale) {
  const t = translate(lang);
  return {
    title: t("إقامات في الطبيعة", "Séjours nature", "Nature stays"),
    bookings: t("حجوزاتي", "Mes séjours", "My stays"),
    host: t("فضاء الشركاء", "Espace hébergeur", "Host dashboard"),
    list: t("أضف مؤسستك", "Proposer mon hébergement", "List your property"),
    arrival: t("الوصول", "Arrivée", "Check-in"),
    departure: t("المغادرة", "Départ", "Check-out"),
    guests: t("المسافرون", "Voyageurs", "Guests"),
    rooms: t("الغرف", "Chambres", "Rooms"),
    total: t("المجموع", "Total", "Total"),
    pay: t("الدفع عند الوصول", "Paiement sur place", "Pay on arrival"),
    perNight: t("لليلة", "par nuit", "per night"),
    search: t("بحث", "Rechercher", "Search"),
    filter: t("تصفية", "Filtres", "Filters"),
    close: t("إغلاق", "Fermer", "Close"),
    back: t("رجوع", "Retour", "Back"),
    nightCount: t("عدد الليالي", "Nuits", "Nights"),
    more: t("عرض الإقامة", "Voir le séjour", "View stay"),
    amenities: {
      wifi: "Wi-Fi",
      parking: t("موقف سيارات", "Parking", "Parking"),
      breakfast: t("الفطور مشمول", "Petit déjeuner inclus", "Breakfast included"),
      pool: t("مسبح", "Piscine", "Pool"),
      accessible: t("ولوج بالكراسي المتحركة", "Accès fauteuil roulant", "Wheelchair access"),
      pets: t("الحيوانات الأليفة مسموحة", "Animaux admis", "Pets welcome"),
      heating: t("تدفئة", "Chauffage", "Heating"),
      restaurant: t("مطعم", "Restaurant", "Restaurant"),
      terrace: t("شرفة", "Terrasse", "Terrace"),
    },
    kinds: {
      auberge: t("نزل", "Auberge", "Inn"),
      guesthouse: t("دار ضيافة", "Maison d’hôtes", "Guesthouse"),
      riad: t("رياض", "Riad", "Riad"),
      lodge: t("كوخ", "Écolodge", "Lodge"),
      camp: t("مخيم", "Bivouac", "Camp"),
    },
    status: {
      pending: t("في انتظار الموافقة", "En attente", "Pending"),
      confirmed: t("مؤكد", "Confirmé", "Confirmed"),
      declined: t("مرفوض", "Refusé", "Declined"),
      cancelled: t("ملغى", "Annulé", "Cancelled"),
      completed: t("مكتمل", "Terminé", "Completed"),
      noShow: t("عدم الحضور", "Absent", "No-show"),
    },
    states: {
      published: t("منشورة", "En ligne", "Published"),
      review: t("قيد المراجعة", "En vérification", "Under review"),
      suspended: t("موقوفة", "Suspendu", "Suspended"),
      changes: t("تحتاج تعديلات", "À modifier", "Changes requested"),
    },
    send: t("إرسال", "Envoyer", "Send"),
    save: t("حفظ", "Enregistrer", "Save"),
    edit: t("تعديل", "Modifier", "Edit"),
    reset: t("مسح الفلاتر", "Réinitialiser", "Reset"),
    price: t("الثمن", "Prix", "Price"),
    rate: t("ثمن الليلة للغرفة بالدرهم", "Tarif par nuit en DH", "Nightly rate in MAD"),
    fee: t("رسوم الإقامة لمرة واحدة", "Frais fixes par séjour", "One-time stay fee"),
    contact: t("رقم الهاتف", "Téléphone", "Phone"),
    review: t("تقييمات النزلاء", "Avis des voyageurs", "Guest reviews"),
    reply: t("ردّ المضيف", "Réponse de l’hôte", "Host response"),
    next: t("التالي", "Suivant", "Next"),
    cancel: t("إلغاء الطلب أو الحجز", "Annuler la réservation", "Cancel reservation"),
    noResults: t(
      "ما لقيناش إقامة بهاد الاختيارات",
      "Aucun séjour ne correspond",
      "No stays match this search",
    ),
  };
}
export function message(lang: SiteLocale, key: string) {
  const t = translate(lang);
  const messages: Record<string, string> = {
    invalid: t(
      "راجع الحقول والصور وعدد الغرف.",
      "Vérifiez les champs, photos et capacités.",
      "Check the fields, photos and room capacity.",
    ),
    phone: t("راجع رقم الهاتف.", "Vérifiez le numéro de téléphone.", "Check the phone number."),
    denied: t(
      "ليست لديك صلاحية لهذه العملية.",
      "Action non autorisée.",
      "You don’t have access to this action.",
    ),
    server: t(
      "تعذر الاتصال بالخدمة. حاول مجدداً.",
      "Service indisponible. Réessayez.",
      "Service unavailable. Please retry.",
    ),
    missing: t(
      "لم يعد هذا العرض متاحاً.",
      "Cette offre est indisponible.",
      "This offer is no longer available.",
    ),
    stale: t(
      "تغيّر العرض. حدّث الصفحة وراجع الثمن والتوفر.",
      "L’offre a changé. Actualisez la page et vérifiez le tarif.",
      "The offer changed. Refresh and check the price and dates.",
    ),
    self: t(
      "استعمل حساب مسافر مستقل للحجز.",
      "Utilisez un compte voyageur distinct.",
      "Use a separate traveller account to book.",
    ),
    sold: t(
      "لا توجد غرف كافية لهذه المدة.",
      "Plus assez de chambres sur ces dates.",
      "Not enough rooms for these dates.",
    ),
    period: t(
      "اختر تواريخ صحيحة، من ليلة إلى 60 ليلة خلال السنتين المقبلتين.",
      "Choisissez de 1 à 60 nuits dans les 2 ans à venir.",
      "Choose 1–60 nights within the next two years.",
    ),
    overlap: t(
      "كاين تداخل بين فترات التسعير. راجع التواريخ.",
      "Les périodes de tarif se chevauchent.",
      "Rate periods overlap.",
    ),
    duplicate: t(
      "عندك طلب لهاد الغرفة فهاد التواريخ. راجع حجوزاتي.",
      "Une demande existe déjà. Consultez vos séjours.",
      "You already have a request for these dates. Check My stays.",
    ),
    photo: t(
      "تعذر رفع الصور. تحقق من الصيغة والحجم.",
      "Envoi impossible. Vérifiez le format et la taille des photos.",
      "Could not upload. Check photo size and format.",
    ),
    coordinates: t(
      "راجع إحداثيات الموقع في المغرب.",
      "Vérifiez la position au Maroc.",
      "Check the location in Morocco.",
    ),
    inUse: t(
      "الغرفة مرتبطة بحجوزات. راجع السعة والعدد المتوفر.",
      "Ces chambres ont des réservations. Vérifiez la capacité et le stock.",
      "Existing reservations require these rooms and capacity.",
    ),
    login: t("سجّل الدخول من جديد.", "Reconnectez-vous.", "Please sign in again."),
    transition: t(
      "لا يمكن تغيير حالة هذا الحجز حالياً.",
      "Ce changement de statut est indisponible.",
      "This change is no longer available.",
    ),
    rateLimit: t("حاول مرة أخرى بعد دقيقة.", "Réessayez dans une minute.", "Retry in a minute."),
    email: t("تعذر إرسال الإشعار.", "Échec de l’envoi.", "Email could not be sent."),
  };
  return messages[key] || messages.server;
}
