import { CodeBlock, Figure, type Article } from "@/components/ReportBody";

const article: Article = {
  title: "Rekoobe: Динамический анализ Linux-бэкдора",
  intro: (
    <p>В изолированной среде Debian 11 <strong>семпл дошел до отправки UDP-данных</strong>. В Debian 13 с <code>vsyscall=xonly</code> <strong>дочерний процесс завершился с <code>SIGSEGV</code></strong> на этапе разрешения имени узла.</p>
  ),
  sections: [
    {
      id: "findings",
      title: "Основные выводы",
      body: (
        <>
          <ul>
            <li>Во всех трех прогонах <code>rename()</code> в <code>/usr/bin/likemae</code> вернул <code>EACCES</code>, поэтому <strong>образец не дошел до создания службы</strong>.</li>
            <li>При отключенном <code>vsyscall</code> образец завершился с <code>SIGSEGV</code> <strong>при вызове <code>time()</code></strong> через устаревшую точку входа <code>0xffffffffff600400</code>. До отправки UDP-данных выполнение не дошло.</li>
            <li>В Debian 13 с <code>vsyscall=xonly</code> образец дошел до разрешения имени узла. <strong>Относительная релокация для записи в <code>.init_array</code> не применилась</strong>, поэтому в ячейке осталось значение <code>0x29a20</code>. При попытке вызвать функцию по этому адресу <strong>дочерний процесс завершился с <code>SIGSEGV</code></strong>. В Debian 11 образец прошел этот этап, отправил UDP-данные и попытался подключиться по TCP.</li>
          </ul>
        </>
      ),
    },
    {
      id: "sample",
      title: "Сведения об образце",
      body: (
        <>
          <table>
            <thead>
              <tr><th>Параметр</th><th>Значение</th></tr>
            </thead>
            <tbody>
              <tr><td>Файл</td><td><code>rekoobe.sample</code></td></tr>
              <tr><td>SHA-256</td><td><code>337674d6349c21d3c66a4245c82cb454fea1c4e9c9d6e3578634804793e3a6d6</code></td></tr>
              <tr><td>Формат</td><td>ELF x86-64, little-endian, статическая компоновка, stripped</td></tr>
              <tr><td>Тип ВПО</td><td>Linux-бэкдор</td></tr>
              <tr><td>Метод</td><td>Динамический анализ с использованием <code>strace</code> и <code>gdb</code></td></tr>
            </tbody>
          </table>
        </>
      ),
    },
    {
      id: "debian-13",
      title: "Первый прогон, Debian 13",
      body: (
        <>
          <p>Образец дошел до <code>rename()</code>, но получил <code>EACCES</code>. Затем он прочитал имя узла и MAC-адрес и завершился с <code>SIGSEGV</code>. До UDP-обмена этот запуск не дошел. </p>
          <CodeBlock language="text">{`rename("/home/userre/samples/rekoobe/rekoobe.sample", "/usr/bin/likemae") = -1 EACCES (Permission denied)
...\x20
ioctl(3, SIOCGIFHWADDR, {ifr_name="enp6s0", ifr_hwaddr={sa_family=ARPHRD_ETHER, sa_data=52:54:00:57:88:06}}) = 0

--- SIGSEGV {si_signo=SIGSEGV, si_code=SEGV_MAPERR, si_addr=0xffffffffff600400} ---
+++ killed by SIGSEGV +++`}</CodeBlock>
          <p>Причина ошибки связана с тем, что образец вызывает <code>time</code> через старый интерфейс <code>vsyscall</code>: он делает <code>call</code> на фиксированный адрес <code>0xffffffffff600400</code>. Работает ли эта точка входа, решает ядро. На целевой VM <code>vsyscall</code> отключен по умолчанию. Для второго прогона я добавил <code>vsyscall=xonly</code> в параметры загрузки ядра через GRUB.</p>
        </>
      ),
    },
    {
      id: "debian-13-xonly",
      title: "Второй прогон, Debian 13 с xonly",
      body: (
        <>
          <p>В трассе родителя (<code>1537</code>) <code>rename()</code> снова вернул <code>EACCES</code>, поэтому автозапуск не был настроен. Образец прошел точку первого сбоя, <strong>создал потомка <code>1538</code></strong> и завершил родительский процесс с кодом <code>0</code>.</p>
          <CodeBlock language="text">{`rename("/home/userre/samples/rekoobe/rekoobe.sample", "/usr/bin/likemae") = -1 EACCES (Permission denied)
...
clone(child_stack=NULL, flags=CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|SIGCHLD, child_tidptr=0x3fef6b30) = 1538
...
+++ exited with 0 +++`}</CodeBlock>
          <p>Потомок подождал 30 секунд, создал UDP-сокет и начал разрешение имени. Локальный сокет службы кеширования <code>nscd</code> отсутствовал (<code>ENOENT</code>). После этого процесс прочитал <code>/etc/nsswitch.conf</code> и загрузил <code>libnss_files.so.2</code>, <code>libc.so.6</code> и <code>ld-linux-x86-64.so.2</code>. Потомок завершился с <code>SIGSEGV</code> при обращении к <code>0x29a20</code>.</p>
          <CodeBlock language="text">{`nanosleep({tv_sec=30, tv_nsec=0}, 0x7ffd1139cee0) = 0
socket(AF_INET, SOCK_DGRAM, IPPROTO_IP) = 0
open("/etc/resolv.conf", O_RDONLY) = 1
...
connect(1, {sa_family=AF_UNIX, sun_path="/var/run/nscd/socket"}, 110) = -1 ENOENT (No such file or directory)
...
open("/etc/nsswitch.conf", O_RDONLY|O_CLOEXEC) = 1
...
open("/lib/x86_64-linux-gnu/libnss_files.so.2", O_RDONLY) = 1
...
open("/lib/x86_64-linux-gnu/libc.so.6", O_RDONLY) = 1
...
open("/lib/x86_64-linux-gnu/ld-linux-x86-64.so.2", O_RDONLY) = 1
...
--- SIGSEGV {si_signo=SIGSEGV, si_code=SEGV_MAPERR, si_addr=0x29a20} ---
+++ killed by SIGSEGV +++`}</CodeBlock>
          <p><strong>Отправки UDP-данных и TCP-подключения в трассе нет</strong>.</p>
          <p>Чтобы выяснить причину сбоя, я повторно запустил образец под GDB с настройкой <code>set follow-fork-mode child</code> для отладки дочернего процесса.</p>
          <CodeBlock language="text">{`Thread 2.1 "rekoobe.sample" received signal SIGSEGV, Segmentation fault.
0x0000000000029a20 in ?? ()
...
(gdb) x/gx $r13
0x7ffff7fcdbc8:  0x0000000000029a20`}</CodeBlock>
          <p><code>bt 6</code> показал адрес возврата <code>0x49428f</code>, а <strong>в листинге перед ним по <code>0x49428b</code> стоит <code>CALL [R13]</code></strong>.</p>
          <Figure file="dynamic-1.png" width={388} height={263}
            caption={"Рисунок 1. Стек вызовов в GDB после SIGSEGV. В кадре #0 виден адрес сбоя 0x29a20, в кадре #1 - адрес возврата 0x49428f."} />
          <CodeBlock language="asm">{`0049428b  41 ff 55 00           CALL         qword ptr [R13]`}</CodeBlock>
          <p>По карте памяти я определил, что адрес ячейки <code>0x7ffff7fcdbc8</code> попадает в область <code>libc.so.6</code>. Чтобы найти эту ячейку в файле, я вычел из ее адреса начало области и прибавил смещение области в файле.</p>
          <CodeBlock language="text">{`0x00007ffff7fcd000 0x00007ffff7fd1000 0x4000             0x1e0000           r--p  /usr/lib/x86_64-linux-gnu/libc.so.6

0x1e0000 + (0x7ffff7fcdbc8 - 0x7ffff7fcd000) = 0x1e0bc8`}</CodeBlock>
          <p>По выводу <code>readelf -SW</code> со смещения <code>0x1e0bc8</code> в файле начинается секция <code>.init_array</code>. Ее виртуальный адрес в ELF - <code>0x1e1bc8</code>.</p>
          <CodeBlock language="text">{`[25] .init_array       INIT_ARRAY      00000000001e1bc8 1e0bc8 000018 08  WA  0   0  8`}</CodeBlock>
          <p>Этот же адрес я нашел в списке релокаций <code>.relr.dyn</code> через <code>readelf -rW</code>.</p>
          <CodeBlock language="text">{`Relocation section '.relr.dyn' at offset 0x27430 contains 35 entries which relocate 1095 locations:
                       00000000001e1bc8  .tbss`}</CodeBlock>
          <p><strong>В памяти осталось исходное значение из файла <code>0x29a20</code></strong>. При переходе по этому адресу дочерний процесс получил <code>SIGSEGV</code>.</p>
          <p>Чтобы проверить гипотезу о несовместимости загрузчика с <code>RELR</code>, я подготовил изолированную VM с Debian 11. В ее <code>libc.so.6</code> для <code>.init_array</code> используются релокации <code>RELA</code>.</p>
        </>
      ),
    },
    {
      id: "debian-11",
      title: "Третий прогон, Debian 11",
      body: (
        <>
          <p>В файле <code>/etc/hosts</code> внутри лабораторной VM я сопоставил доменное имя <code>c.linux-hosts.com</code> с локальным адресом <code>127.0.0.1</code>.</p>
          <p>На Debian 11 образец дошел до <code>sendto()</code>: <strong>ядро приняло 67 байт для отправки по UDP</strong> на <code>127.0.0.1:10010</code>. При чтении ответа <code>recvfrom()</code> вернуло <code>ECONNREFUSED</code>: на порту назначения не было получателя, и Linux сообщил об ошибке предыдущей отправки при попытке прочитать ответ. <strong>Попытка TCP-подключения к <code>127.0.0.1:50300</code> тоже завершилась с <code>ECONNREFUSED</code></strong>.</p>
          <CodeBlock language="text">{`socket(AF_INET, SOCK_DGRAM, IPPROTO_IP) = 0
...
connect(0, {sa_family=AF_INET, sin_port=htons(10010), sin_addr=inet_addr("127.0.0.1")}, 16) = 0
sendto(0, "userre@rekoobe-lab11@#@52:54:00:"..., 67, 0, NULL, 0) = 67
recvfrom(0, 0x7ffe499e4090, 1024, 0, NULL, NULL) = -1 ECONNREFUSED (Connection refused)
close(0) = 0
socket(AF_INET, SOCK_STREAM, IPPROTO_IP) = 0
...
connect(0, {sa_family=AF_INET, sin_port=htons(50300), sin_addr=inet_addr("127.0.0.1")}, 16) = -1 ECONNREFUSED (Connection refused)
close(0) = 0
...
+++ killed by SIGTERM +++`}</CodeBlock>
          <p>Прогон на Debian 11 остановлен по лимиту в 45 секунд. <code>systemctl --user show</code> подтвердил <code>Result=timeout</code>. <strong>До обработки команд образец не дошел</strong>.</p>
        </>
      ),
    },
    {
      id: "conclusion",
      title: "Заключение и ограничения",
      body: (
        <>
          <p>В ходе динамического анализа удалось подтвердить часть выводов статического анализа. Образец пытался настроить автозапуск, собирал информацию о системе, отправлял данные по UDP и пытался установить TCP-соединение.</p>
          <p>По результатам статического анализа можно предположить, что для обмена командами образец использует <strong>собственный прикладной протокол поверх TCP</strong>. Перед приемом команд он проверяет начальное сообщение, а при обработке следующих сообщений проверяет их длину и целостность.</p>
          <p>Во время исследования возникли проблемы совместимости образца с окружением Debian 13, связанные с отключенным <code>vsyscall</code> и необработанной релокацией <code>RELR</code>. В Debian 11 образец успешно прошел оба этапа.</p>
          <p>Настроить автозапуск образцу не удалось из-за недостаточных прав пользователя. Обработку команд проверить в динамике также не удалось, поскольку в изолированном окружении отсутствовал управляющий сервер и попытка TCP-подключения завершилась с <code>ECONNREFUSED</code>. Назначение обработчиков команд установлено в ходе статического анализа.</p>
        </>
      ),
    },
  ],
};

export default article;
