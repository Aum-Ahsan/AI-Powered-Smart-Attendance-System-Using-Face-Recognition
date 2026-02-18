const Footer = () => {
  return (
    <footer className="w-full py-8 text-center border-t border-slate-100 bg-white">
      <p className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.2em]">
        &copy; {new Date().getFullYear()} University Smart Systems • Institutional Attendance Suite
      </p>
    </footer>
  );
};

export default Footer;