-- phpMyAdmin SQL Dump
-- version 5.2.2
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Feb 24, 2026 at 04:31 PM
-- Server version: 8.4.3
-- PHP Version: 8.3.16

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `c1dbops`
--

-- --------------------------------------------------------

--
-- Table structure for table `affectation_entreprise`
--

CREATE TABLE `affectation_entreprise` (
  `id` int NOT NULL,
  `id_user` int NOT NULL,
  `id_opperat_saisie` int NOT NULL,
  `id_centre` int NOT NULL,
  `statut` int NOT NULL DEFAULT '1',
  `DATECREATION` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

--
-- Dumping data for table `affectation_entreprise`
--

INSERT INTO `affectation_entreprise` (`id`, `id_user`, `id_opperat_saisie`, `id_centre`, `statut`, `DATECREATION`) VALUES
(5, 1, 0, 196, 1, '2020-10-22 23:00:42'),
(6, 2, 0, 197, 1, '2020-10-22 23:00:42'),
(7, 3, 0, 200, 1, '2020-10-22 23:00:42'),
(8, 4, 0, 196, 1, '2020-10-22 23:00:42'),
(9, 4, 0, 197, 1, '2020-10-22 23:00:42'),
(10, 4, 0, 200, 1, '2020-10-22 23:00:42'),
(11, 4, 0, 201, 1, '2020-10-22 23:00:42'),
(12, 4, 0, 220, 1, '2020-10-22 23:00:42'),
(13, 5, 0, 220, 1, '2020-10-22 23:00:42'),
(14, 6, 0, 250, 1, '2020-10-22 23:00:42'),
(15, 6, 0, 251, 1, '2020-10-22 23:00:42'),
(16, 6, 0, 254, 1, '2020-10-22 23:00:42'),
(17, 7, 0, 253, 1, '2020-10-22 23:00:42'),
(18, 7, 0, 252, 1, '2021-01-21 18:00:42'),
(19, 8, 0, 196, 1, '2023-11-17 23:00:42'),
(20, 8, 0, 197, 1, '2023-11-17 23:00:42'),
(21, 8, 0, 200, 1, '2023-11-17 23:00:42'),
(22, 8, 0, 201, 1, '2023-11-17 23:00:42'),
(23, 8, 0, 220, 1, '2023-11-17 23:00:42'),
(24, 9, 0, 196, 1, '2024-01-30 23:00:42'),
(25, 9, 0, 197, 1, '2024-01-30 23:00:42'),
(26, 9, 0, 200, 1, '2024-01-30 23:00:42'),
(27, 9, 0, 201, 1, '2024-01-30 23:00:42'),
(28, 9, 0, 220, 1, '2024-01-30 23:00:42'),
(29, 10, 0, 196, 1, '2024-01-30 23:00:42'),
(30, 10, 0, 197, 1, '2024-01-30 23:00:42'),
(31, 10, 0, 200, 1, '2024-01-30 23:00:42'),
(32, 10, 0, 201, 1, '2024-01-30 23:00:42'),
(33, 10, 0, 220, 1, '2024-01-30 23:00:42'),
(34, 11, 0, 287, 1, '2025-02-14 20:51:42'),
(35, 11, 0, 288, 1, '2025-02-14 20:51:42');

-- --------------------------------------------------------

--
-- Table structure for table `centre`
--

CREATE TABLE `centre` (
  `IDCENTR` mediumint UNSIGNED NOT NULL,
  `IDDIST` mediumint UNSIGNED NOT NULL,
  `NOMCENTR` text NOT NULL,
  `RESPONSABLE` varchar(255) NOT NULL,
  `CONTACT` varchar(255) NOT NULL,
  `LAT` varchar(10) NOT NULL,
  `LON` varchar(10) NOT NULL,
  `NATURECENTRE_ID` int NOT NULL DEFAULT '1' COMMENT 'IDNATURE CENTRE =1 public 2=semi prive 3= prive 4=Ecole',
  `IDCOMMUNE` int NOT NULL,
  `REABONNEMENT_SMS` int NOT NULL DEFAULT '0'
) ENGINE=MyISAM DEFAULT CHARSET=latin1;

--
-- Dumping data for table `centre`
--

INSERT INTO `centre` (`IDCENTR`, `IDDIST`, `NOMCENTR`, `RESPONSABLE`, `CONTACT`, `LAT`, `LON`, `NATURECENTRE_ID`, `IDCOMMUNE`, `REABONNEMENT_SMS`) VALUES
(1, 1, 'CSU SINE', 'OUATTARA SEYDOU', '02255009', '0', '0', 1, 1, 0),
(2, 1, 'CSU PETIT PARIS', 'TRAORE CHEICK OUMAR', '48409689', '0', '0', 1, 1, 0),
(3, 1, 'CSU KARAKORO', 'KOUADIO KOFFI ARSENE', '49890973', '0', '0', 1, 1, 0),
(4, 1, 'CSR KONI', 'SOEUR OUSUELO GAINER', '05827405', '0', '0', 1, 1, 0),
(5, 1, 'CSR LATAHA', 'BERTE BAKARY', '44085268', '0', '0', 1, 1, 0),
(6, 1, 'CSU KOKO ION', 'DIARRASSOUBABA NAMONGO LAMISSA', '03436349', '0', '0', 1, 1, 0),
(7, 1, 'CSU NAPIU', 'NIAMBELE ISSOUF', '09258336', '0', '0', 1, 1, 0),
(8, 1, 'CSU KOMBORODOUGOU', 'KONE SEHENA', '07663070', '0', '0', 1, 1, 0),
(9, 1, 'DR BALEKAHA', 'OKOUE ALEXANDRE', '02410893', '0', '0', 1, 1, 0),
(10, 1, 'CSR KAFIOKAHA', 'KOUAKOU SACRO RODRIGUE', '02086949', '0', '0', 1, 1, 0),
(11, 1, 'PMI', 'TRAORE D MARTIAL', '01683496', '0', '0', 1, 1, 0),
(12, 1, 'DDS KORHOGO', 'COULIBALY ISSOUFOU', '08128291', '0', '0', 1, 1, 0),
(13, 1, 'DR BINGUEDOUGOU', 'N\\\'GUESSAN YAO THEODORE', '04290010', '0', '0', 1, 1, 0),
(14, 1, 'CSU M\\\'BENGUE', 'KOUADIO YAO LAMBERT', '07586631', '0', '0', 1, 1, 0),
(15, 1, 'CSR SEGUETIELLE', 'YEO SINSIRE RAYMOND', '47694139', '0', '0', 1, 1, 0),
(16, 1, 'CSU NIOFOIN', 'SORO DONASSIHI', '46194100', '0', '0', 1, 1, 0),
(17, 1, 'CSU SIMASSO', 'SIABA LAURENT', '05673492', '0', '0', 1, 1, 0),
(18, 1, 'CSU TORGO', 'SILUE TORNA', '48385972', '0', '0', 1, 1, 0),
(19, 1, 'CSU KANOMOBA', 'TRAORE BRAHIMA', '05535781', '0', '0', 1, 1, 0),
(20, 1, 'DR BAHOU AKAHA', 'OUATTARA ISSA', '08361287', '0', '0', 1, 1, 0),
(21, 1, 'CSU DIKO', 'CAMARA FANTA', '01764576', '0', '0', 1, 1, 0),
(23, 1, ' CSU TIORO', '', '', '0', '0', 1, 1, 0),
(25, 86, 'INHP-TREICHVILLE', 'Miss Larissa', '0759206097', '5.294508', '-4.004937', 1, 86, 1),
(26, 86, 'INHP-PORT-BOUET', '', '', '0', '0', 1, 86, 1),
(27, 86, 'INHP-YOP', '', '', '0', '0', 1, 86, 1),
(28, 91, 'HG-PORT-BOUET', '', '', '0', '0', 1, 35, 0),
(29, 91, 'CSU-VRIDI CANAL', '', '', '0', '0', 1, 35, 0),
(30, 91, 'CSU-PORT-BOUET GONZAGUE', '', '', '0', '0', 1, 35, 0),
(31, 36, 'PMI COCODY', '', '', '0', '0', 1, 36, 0),
(32, 36, 'CSU ANGRE', '', '', '0', '0', 1, 36, 0),
(33, 36, 'MERE MARIA', '', '', '0', '0', 1, 36, 0),
(34, 35, 'HG KOUMASSI', '', '', '0', '0', 1, 35, 0),
(35, 91, 'GROUPE CARITAS', '', '', '0', '0', 1, 35, 0),
(36, 91, 'CSU-PORT-BOUET DERRIERE WARF', '', '', '0', '0', 1, 35, 0),
(37, 91, 'CSU-VRIDI CITE', '', '', '0', '0', 1, 35, 0),
(38, 38, 'PMI ABOBO MARCHE', '', '', '0', '0', 1, 38, 0),
(39, 38, 'HG FHB ABOBO', '', '', '0', '0', 1, 38, 0),
(40, 37, 'CSU ABOBOTE', '', '', '0', '0', 1, 37, 0),
(41, 37, 'EL RALPHA', '', '', '0', '0', 1, 37, 0),
(42, 36, 'NIMATOULLAH', '', '', '0', '0', 1, 36, 0),
(43, 36, 'ANONO', '', '', '0', '0', 1, 36, 0),
(44, 36, 'CSU RIVIERA PALMERAIE', '', '', '0', '0', 1, 36, 1),
(45, 28, 'MARTERNITE-WILLY', '', '', '0', '0', 1, 28, 0),
(46, 28, 'DISPENSAIRE DE WILLY', '', '', '0', '0', 1, 28, 0),
(47, 28, 'ADJAME CROIX ROUGE', '', '', '0', '0', 1, 28, 0),
(48, 28, 'CSU MARIE THERESE ADJAME', '', '', '0', '0', 1, 28, 0),
(49, 34, 'HG-TREICHVILLE', '', '', '0', '0', 1, 34, 0),
(50, 34, 'HG MARCORY', '', '', '0', '0', 1, 34, 0),
(51, 28, 'MATERNITE-ATTECOUBE', '', '', '0', '0', 1, 28, 0),
(52, 34, 'CSU ANOUMANBO', '', '', '0', '0', 1, 34, 0),
(53, 28, 'FSU- PLATEAU', '', '', '0', '0', 1, 28, 0),
(54, 28, 'CSU ADJAME-SANTE', '', '', '0', '0', 1, 28, 0),
(55, 28, 'CSU ADJAME 220LOGT', '', '', '0', '0', 1, 28, 0),
(56, 29, 'CSU COM ANDOKOI', '', '', '0', '0', 2, 29, 0),
(57, 29, 'FSU COM WASSAKARA', '', '', '0', '0', 1, 29, 0),
(58, 38, 'FSU COM ABOBO SAGBE', '', '', '0', '0', 1, 38, 0),
(59, 37, 'CSU ABOBO BAOULE', '', '', '0', '0', 1, 37, 0),
(60, 29, 'FSU YOP TOIT ROUGE', '', '', '0', '0', 1, 29, 0),
(61, 34, 'CSU COM ALIODAN', '', '', '0', '0', 1, 34, 0),
(62, 29, 'CSU NAZARIEN', '', '', '0', '0', 1, 29, 0),
(63, 30, 'HG-YOPOUGON', '', '', '0', '0', 1, 30, 0),
(64, 91, 'CENTRE SOCIAL PORT-BOUET', '', '', '0', '0', 1, 35, 0),
(65, 91, 'CROIX ROUGE PORT-BOUET', '', '', '0', '0', 1, 35, 0),
(66, 29, 'FSU-COM YOP KOWEIT', '', '', '0', '0', 1, 29, 0),
(67, 29, 'FSU-COM YOP KOUTE', '', '', '0', '0', 1, 29, 0),
(68, 37, 'CSU-COM  KENNEDY  CLOUETCHA', '', '', '0', '0', 1, 37, 0),
(69, 37, 'CSU COM HKB ABOBO', '', '', '0', '0', 1, 38, 0),
(70, 34, 'CSU-COM ARRAS3', '', '', '0', '0', 1, 34, 0),
(71, 28, 'CMS ADJAME MUNICIPALITE', '', '', '0', '0', 1, 28, 0),
(72, 28, 'PLATEAU INSP', '', '', '0', '0', 1, 28, 0),
(73, 28, 'ATTECOUBE PMI LOCODJRO', '', '', '0', '0', 1, 28, 0),
(74, 28, 'PMI ABOBODOUME', '', '', '0', '0', 1, 28, 0),
(75, 30, 'FSU COM YOP PORTBOUET2', '', '', '0', '0', 1, 30, 0),
(76, 30, 'FSU COM YOP GESCO', '', '', '0', '0', 1, 30, 0),
(77, 30, 'AGFOSIN YOP NIANGON', '', '', '0', '0', 1, 30, 0),
(78, 36, 'CSHKB Blockhauss', '', '0706007368', '0', '0', 1, 36, 0),
(79, 36, 'HG BINGERVILLE', '', '', '0', '0', 1, 36, 0),
(80, 36, 'PMI BINGERVILLE', '', '', '0', '0', 1, 36, 0),
(81, 35, 'CENTRE FATIMA', '', '', '0', '0', 1, 35, 0),
(82, 35, 'ZONE INDUSTRIELLE', '', '', '0', '0', 1, 35, 0),
(83, 35, 'CSU PANGOLIN', '', '0747911634', '0', '0', 1, 35, 0),
(84, 35, 'CSU COM AKROMIABLA', '', '', '0', '0', 1, 35, 0),
(85, 35, 'CENTRE SOCIAL', '', '', '0', '0', 1, 35, 0),
(86, 35, 'CSU COM ZOE BRUNO', '', '', '0', '0', 1, 35, 0),
(87, 35, 'CENTRE MEDICAL ENFANT JESUS', '', '', '0', '0', 1, 35, 0),
(88, 35, 'CSU COM DIVO', '', '', '0', '0', 1, 35, 0),
(89, 35, 'CIAK', '', '', '0', '0', 1, 35, 0),
(90, 37, 'CSU.COM HKB BANCO SUD ABOBO', '', '', '0', '0', 1, 37, 0),
(91, 38, 'CSU.COM PK18 ASSOMIN ABOBO', '', '', '0', '0', 1, 38, 0),
(92, 37, 'CSU.COM ABOBO BOCABO', '', '', '0', '0', 1, 37, 0),
(93, 39, 'HG ANYAMA', '', '', '0', '0', 1, 39, 0),
(94, 39, 'ATP ANYAMA', '', '', '0', '0', 1, 39, 0),
(95, 39, 'DON ORION', '', '', '0', '0', 1, 39, 0),
(96, 39, 'DISPENSAIRE URBAIN ANYAMA', '', '', '0', '0', 1, 39, 0),
(97, 39, 'CHRIST ROI ANYAMA', '', '', '0', '0', 1, 39, 0),
(98, 30, 'CSU LOKOA', '', '', '0', '0', 1, 30, 0),
(99, 30, 'CSU SONGON YOP OUEST 2', '', '', '0', '0', 1, 30, 0),
(100, 71, 'HG BONOUA', '', '', '0', '0', 1, 71, 0),
(101, 71, 'CS YAHOU BONOUA', '', '', '0', '0', 1, 71, 0),
(102, 30, 'CSU ADIOPODOUME YOP OUEST 2', '', '', '0', '0', 1, 30, 0),
(103, 69, 'CHR ABOISSO', '', '', '0', '0', 1, 69, 0),
(104, 31, 'CS DABOU', '', '', '0', '0', 1, 31, 0),
(105, 30, 'CSU AZITO YOP OUEST 2', '', '', '0', '0', 1, 30, 0),
(106, 30, 'CSU LOKOA YOP OUEST 2', '', '', '0', '0', 1, 30, 0),
(107, 30, 'DISP SOEURS CATHERINE YOP OUEST 2', '', '', '0', '0', 1, 30, 0),
(108, 30, 'FSU ADIOPODOUME YOP OUEST 2', '', '', '0', '0', 1, 30, 0),
(109, 69, 'PMI ABOISSO', '', '', '0', '0', 1, 69, 0),
(110, 39, 'CS ANYAMA', '', '', '0', '0', 1, 39, 0),
(111, 36, 'CS COM BINGERVILLE', '', '', '0', '0', 1, 36, 0),
(112, 31, 'HG DABOU', '', '', '0', '0', 1, 31, 0),
(113, 35, 'CSU COM HB KOUMASSI', '', '', '0', '0', 1, 35, 0),
(114, 86, 'COLLECTIVITE INHP PB', '', '', '0', '0', 1, 86, 1),
(115, 71, 'HG GRAND BASSAM', '', '', '0', '0', 1, 71, 0),
(116, 24, 'PMI YAKRO', '', '', '0', '0', 1, 24, 0),
(117, 24, 'CHR YAKRO', '', '', '0', '0', 1, 24, 0),
(118, 24, 'CSU COM YAKRO DIOULABOUGOU', '', '', '0', '0', 1, 24, 0),
(119, 86, 'INHP YAKRO', '', '', '0', '0', 1, 86, 1),
(120, 24, 'CS YAKRO', '', '', '0', '0', 1, 24, 0),
(121, 24, 'CSU NZUESSI', '', '', '0', '0', 1, 24, 0),
(122, 32, 'HG JACQUEVILLE', '', '', '0', '0', 1, 32, 0),
(123, 24, 'CMS WALE', '', '', '0', '0', 1, 24, 0),
(124, 24, 'CSU MOROFE', '', '', '0', '0', 1, 24, 0),
(125, 39, 'CSU ATTINGUE', '', '', '0', '0', 1, 39, 0),
(126, 39, 'CSR ATTIEKOI', '', '', '0', '0', 1, 39, 0),
(127, 39, 'DR AHOUABO', '', '', '0', '0', 1, 39, 0),
(128, 32, 'DISP SASSAKO-BEGNINI', '', '', '0', '0', 1, 32, 0),
(129, 32, 'MAT SASSAKO-BEGNINI', '', '', '0', '0', 1, 32, 0),
(130, 32, 'DISP NDJEM', '', '', '0', '0', 1, 32, 0),
(131, 32, 'DISP IROBO', '', '', '0', '0', 1, 32, 0),
(132, 39, 'BROFODOUME', '', '', '0', '0', 1, 39, 0),
(133, 39, 'EBIMPE', '', '', '0', '0', 1, 39, 0),
(134, 39, 'CLINIQUE LE JOURDAIN', '', '', '0', '0', 1, 39, 0),
(135, 39, 'AKOUPE', '', '', '0', '0', 1, 39, 0),
(136, 39, 'AHOUE', '', '', '0', '0', 1, 39, 0),
(137, 39, 'AZAGUIE BLIDA', '', '', '0', '0', 1, 39, 0),
(138, 39, 'MPODY', '', '', '0', '0', 1, 39, 0),
(139, 39, 'LA ME', '', '', '0', '0', 1, 39, 0),
(140, 91, 'FSU VRIDI3', '', '', '0', '0', 1, 35, 0),
(141, 11, 'DDS SAN-PEDRO_COM-SUD', '', '', '0', '0', 1, 11, 0),
(142, 11, 'DDS SAN-PEDRO_COM-NE', '', '', '0', '0', 1, 11, 0),
(143, 11, 'DDS SAN-PEDRO', '', '', '0', '0', 1, 11, 0),
(144, 11, 'CHR SAN-PEDRO', '', '', '0', '0', 1, 11, 0),
(145, 11, 'CENTRE SOCIAL SAN-PEDRO', '', '', '0', '0', 1, 11, 0),
(146, 11, 'SSSU SAN-PEDRO', '', '', '0', '0', 1, 11, 0),
(147, 11, 'MATERNITE HKB BARDOT', '', '', '0', '0', 1, 11, 0),
(148, 11, 'PMI SAN-PEDRO', '', '', '0', '0', 1, 11, 0),
(149, 11, 'INFIRMERIE PRIVEE DJIGUIYA', '', '', '0', '0', 1, 11, 0),
(150, 11, 'CS NOTRE DAME DE LA CONSOLATA', '', '', '0', '0', 1, 11, 0),
(151, 11, 'MATERNITE ZIMBABWE', '', '', '0', '0', 1, 11, 0),
(152, 11, 'CENTRE DE SANTE TERRE ROUGE', '', '', '0', '0', 1, 11, 0),
(153, 13, 'CENTRE SOCIAL SOUBRE', '', '', '0', '0', 1, 13, 0),
(154, 13, 'CSR KONEDOUGOU', '', '', '0', '0', 1, 13, 0),
(155, 13, 'CSR OBROUAYO', '', '', '0', '0', 1, 13, 0),
(156, 13, 'CSU YABAYO', '', '', '0', '0', 1, 13, 0),
(157, 13, 'DDS SOUBRE', '', '', '0', '0', 1, 13, 0),
(158, 13, 'DR LESSIRI', '', '', '0', '0', 1, 13, 0),
(159, 13, 'HG SOUBRE', '', '', '0', '0', 1, 13, 0),
(160, 13, 'NOTRE DAME CALVAIRE', '', '', '0', '0', 1, 13, 0),
(161, 87, 'CSR DAHILI', '', '', '0', '0', 1, 87, 0),
(162, 87, 'DR GNAKOREAGUI', '', '', '0', '0', 1, 87, 0),
(163, 87, 'DR GNAMANGUI', '', '', '0', '0', 1, 87, 0),
(164, 87, 'DR IPOU N\\\\\\\'DRIKRO ZIAGUI', '', '', '0', '0', 1, 87, 0),
(165, 87, 'DR WALLEBO', '', '', '0', '0', 1, 87, 0),
(166, 87, 'DR TOUAGUI 2', '', '', '0', '0', 1, 87, 0),
(167, 87, 'HG MEAGUI', '', '', '0', '0', 1, 87, 0),
(168, 87, 'MATERNITE POGREAGUI', '', '', '0', '0', 1, 87, 0),
(169, 6, 'HG AGBOVILLE', '', '', '0', '0', 1, 6, 0),
(170, 6, 'PMI AGBOVILLE', '', '', '0', '0', 1, 6, 0),
(171, 91, 'FSU COM VRIDI 3', '', '', '0', '0', 1, 35, 0),
(172, 71, 'PMI GRD BASSAM', '', '', '0', '0', 1, 71, 0),
(173, 71, 'CENTRE SOCIAL GRD BASSAM', '', '', '0', '0', 1, 71, 0),
(174, 19, 'CSU GARAGE', '', '', '0', '0', 1, 19, 0),
(175, 19, 'MATERNITE MUN. KENNEDY', '', '', '0', '0', 1, 19, 0),
(176, 19, 'DDS-Daloa', '', '', '0', '0', 1, 19, 0),
(177, 19, 'PMI-DALOA', '', '', '0', '0', 1, 19, 0),
(178, 38, 'CSU COM BOCABO', '', '', '0', '0', 1, 38, 0),
(179, 38, 'CSU COM AGOUETO', '', '', '0', '0', 1, 38, 0),
(180, 38, 'CSU COM ASSOMIN', '', '', '0', '0', 1, 38, 0),
(181, 38, 'ABOBO ANONKOUA KOUTE', '', '', '0', '0', 1, 38, 0),
(182, 37, 'CES ABOBOTE', '', '', '0', '0', 1, 37, 0),
(183, 37, 'ABOBO AKEIKOI', '', '', '0', '0', 1, 37, 0),
(184, 37, 'FSU COM ABOBO AVOCATIER', '', '', '0', '0', 1, 37, 0),
(185, 37, 'CES CLOUETCHA', '', '', '0', '0', 1, 37, 0),
(186, 38, 'ABOBO-SOUTRA', '', '', '0', '0', 1, 38, 0),
(187, 38, 'FSU COM ANOKOI', '', '', '0', '0', 1, 38, 0),
(188, 53, 'CHR DIMBOKRO', '', '', '0', '0', 1, 53, 0),
(189, 53, 'PMI DIMBOKRO', '', '', '0', '0', 1, 53, 0),
(190, 53, 'NDA DIMBOKRO', '', '', '0', '0', 1, 53, 0),
(191, 86, 'INHP DIMBOKRO', '', '', '0', '0', 1, 86, 1),
(192, 53, 'CENTRE SOCIAL DIMBOKRO', '', '', '0', '0', 1, 53, 0),
(193, 34, 'CS TREICHVILLE', '', '', '0', '0', 1, 34, 0),
(194, 36, 'HMA', '', '', '0', '0', 1, 36, 0),
(195, 28, 'CSU COM MACACI', '', '', '0', '0', 1, 28, 0),
(196, 86, 'PETROIVOIRE', 'TRESOR PUBLIC', '', '0', '0', 1, 86, 0),
(197, 86, 'ORANGE CI', 'ORANGE CI', '', '0', '0', 1, 86, 0),
(198, 34, 'FDFP', '', '', '0', '0', 1, 34, 0),
(199, 6, 'AZAGUIE', '', '', '0', '0', 1, 6, 0),
(200, 86, 'ANADER', 'ANADER', '', '0', '0', 1, 86, 0),
(201, 86, 'NOTRE DAME', 'NOTRE DAME', '', '0', '0', 1, 86, 0),
(219, 35, 'ST-MICHEL', '', '', '0', '0', 1, 35, 0),
(202, 86, 'ORANGE EVAC', 'ORANGE', '', '', '', 1, 86, 0),
(203, 86, 'INHP BOUAKE', '', '', '0', '0', 1, 86, 1),
(204, 73, 'PMI SOKOURA', '', '', '0', '0', 1, 73, 0),
(205, 73, 'CSU SOKOURA', '', '', '0', '0', 1, 73, 0),
(206, 73, 'CSU BELLE-VILLE', '', '', '0', '0', 1, 73, 0),
(207, 73, 'CSC KOTIA KOFFIKRO', '', '', '0', '0', 1, 73, 0),
(208, 73, 'MATERNITE TOURE', '', '', '0', '0', 1, 73, 0),
(209, 72, 'CSU DIEZOU KOUAMEKRO', '', '', '0', '0', 1, 72, 0),
(210, 72, 'CV DISTRICT', '', '', '0', '0', 1, 72, 0),
(211, 72, 'PEDIATRIE CHU BOUAKE', '', '', '0', '0', 1, 72, 0),
(212, 72, 'HP NGATTAKRO', '', '', '0', '0', 1, 72, 0),
(213, 72, 'CSU BROUKRO', '', '', '0', '0', 1, 72, 0),
(214, 72, 'CSU DARES SALAM', '', '', '0', '0', 1, 72, 0),
(215, 72, 'FSU AHOUGNANSSOU', '', '', '0', '0', 1, 72, 0),
(216, 74, 'CSU KOKO', '', '', '0', '0', 1, 74, 0),
(217, 74, 'CSU NIMBO', '', '', '0', '0', 1, 74, 0),
(218, 74, 'CSU AIR FRANCE', '', '', '0', '0', 1, 74, 0),
(220, 86, 'NESTLE CRD', '', '', '0', '0', 1, 86, 0),
(221, 36, 'CSU GENIE 2000', '', '', '0', '0', 1, 36, 0),
(222, 86, 'NSIA', '', '', '0', '0', 1, 86, 0),
(223, 26, 'TOUMODI', '', '', '0', '0', 1, 26, 0),
(224, 26, 'HG TOUMODI', '', '', '0', '0', 1, 26, 0),
(225, 26, 'CSU BINAVA', '', '', '0', '0', 1, 26, 0),
(226, 26, 'CS TOUMODI', '', '', '0', '0', 1, 26, 0),
(227, 66, 'NDA', '', '', '0', '0', 1, 66, 0),
(228, 66, 'DISPENSAIRE', '', '', '0', '0', 1, 66, 0),
(229, 66, 'CNPS', '', '', '0', '0', 1, 66, 0),
(230, 66, 'CHR', '', '', '0', '0', 1, 66, 0),
(231, 66, 'ONG', '', '', '0', '0', 1, 66, 0),
(232, 40, 'PMI BOUAFLE', '', '', '0', '0', 1, 40, 0),
(233, 40, 'MATERNITE DIOULABOUGOU', '', '', '0', '0', 1, 40, 0),
(234, 40, 'CHR BOUAFLE', '', '', '0', '0', 1, 40, 0),
(235, 86, 'SOUSCRIPTION EN LIGNE', 'WEB', '', '', '', 1, 86, 0),
(236, 86, 'ANSUT', '', '', '0', '0', 1, 86, 0),
(237, 35, 'KOUMASSI NORD-EST 05', '', '', '0', '0', 1, 35, 0),
(238, 34, 'CMC TREICHVILLE', 'M ARMEL', '22540235894', '0', '0', 1, 34, 0),
(239, 24, 'CSU NZUESSI', '', '', '0', '0', 2, 24, 0),
(240, 29, 'POLYCLINIQUE YOPOUGON', '', '', '0', '0', 1, 29, 0),
(241, 88, 'HG MBATTO', '0', '0', '0', '0', 1, 88, 0),
(242, 59, 'CHR ABENGOUROU', '', '', '0', '0', 1, 59, 0),
(243, 59, 'PMI ABENGOUROU', '', '', '0', '0', 1, 59, 0),
(244, 59, 'MATERNITE ABENGOUROU', '', '', '0', '0', 1, 59, 0),
(245, 86, 'CENTRE ALIVE FORMATION', '', '', '5.294508', '-4.004937', 1, 86, 0),
(246, 86, 'ORANGE OM', 'ORANGE CI', '', '', '', 1, 86, 0),
(247, 29, 'YOPOUGON SANTE', '', '', '0', '0', 1, 29, 0),
(248, 5, 'HG ADZOPE', '', '', '0', '0', 1, 5, 0),
(249, 5, 'PMI ADZOPE', '', '', '0', '0', 1, 5, 0),
(250, 86, 'CNET 2020-2021', 'DR NYAMIEN', '0506177747', '0', '0', 4, 86, 0),
(251, 86, 'CNET 2019-2020', 'DR NYAMIEN', '0506177747', '0', '0', 4, 86, 0),
(252, 86, 'INFAS 2020-2021', 'DR ', '', '0', '0', 4, 86, 0),
(253, 86, 'INFAS 2019-2020', 'DR ', '', '0', '0', 4, 86, 0),
(254, 86, 'CNET 2018-2019', '', '0506177747', '0', '0', 4, 86, 0),
(255, 86, 'INHP BINGERVILLE', '', '', '0', '0', 1, 86, 1),
(256, 86, 'COLLECTIVITE BINGER', '', '', '0', '0', 2, 86, 0),
(257, 86, 'INHP ABOBO', '', '', '0', '0', 1, 86, 1),
(258, 29, 'CSU COM YAO SEHI', '', '', '0', '0', 1, 29, 0),
(259, 37, 'CS ABOBO SOEUR', '', '', '0', '0', 1, 37, 0),
(260, 29, 'CS YOP CITE MACA', '', '', '0', '0', 2, 29, 0),
(261, 79, 'HG NIAKARA', '', '', '0', '0', 1, 79, 0),
(262, 79, 'PMI NIAKARA', '', '', '0', '0', 1, 79, 0),
(264, 86, 'INHP ABOBO ANTENNE HABITAT', 'M. SEKA', '2250708368762', '0', '0', 1, 86, 1),
(265, 86, 'CNET 2021-2022', 'DR HENRY', '0506177747', '0', '0', 1, 86, 0),
(266, 30, 'FSU MICAO', '', '', '0', '0', 1, 30, 0),
(267, 36, 'FSU COLOMBIE', '', '', '0', '0', 1, 36, 0),
(268, 36, 'CSU COM HENRIETTE DIABATE', '', '', '0', '0', 1, 36, 0),
(269, 86, 'CHU DE NICE(FRANCE)', '', '', '0', '0', 1, 86, 0),
(270, 36, 'CSU GBAGBA V1', '', '0709282074', '0', '0', 1, 36, 0),
(271, 86, 'POLICLINIQUE INDENIE', '', '', '0', '0', 1, 86, 0),
(272, 38, 'CS COM ABOBO BC', '', '', '0', '0', 1, 38, 0),
(273, 13, 'GRD ENDEMIE DE SOUBRE', '', '', '0', '0', 1, 13, 0),
(274, 36, 'CSM MPOUTO', '', '', '0', '0', 1, 36, 0),
(275, 43, 'CHR DE MAN', '', '', '0', '0', 1, 43, 0),
(276, 5, 'CHR ADZOPE', '', '', '0', '0', 1, 5, 0),
(277, 43, 'CSU LIBREVILLE MAN', '', '', '0', '0', 1, 43, 0),
(278, 43, 'PMI MAN', '', '', '0', '0', 1, 43, 0),
(279, 43, 'HKB MAN', '', '', '0', '0', 1, 43, 0),
(280, 43, 'CSU GRD GBAPLEU MAN', '', '', '0', '0', 1, 43, 0),
(281, 28, 'HG ADJAME', '', '', '0', '0', 1, 28, 0),
(282, 36, 'CSU COM ANGRE', 'BEDI VANESSA', '', '0', '0', 1, 0, 1),
(283, 30, 'HG YOPOUGON', 'PONET JOELLE', '', '0', '0', 1, 0, 0),
(284, 30, 'BIMBRESSO', '', '', '0', '0', 1, 0, 0),
(285, 66, 'CMP', '', '', '0', '0', 1, 0, 0),
(286, 66, 'PMI DIVO', 'Dominique Kouamé', '0709284017', '0', '0', 1, 0, 0),
(287, 86, 'SGCI SIEGE', 'SARA', '2250585209064', '0', '0', 1, 0, 0),
(288, 86, 'SGCI PLATEAU', '', '', '0', '0', 1, 0, 0),
(289, 39, 'CSU ANYAMA', 'Boli Mickael', '0779269413', '0', '0', 1, 0, 0),
(290, 30, 'FSUCOM ADIOPODOUME KM17', '', '', '0', '0', 1, 0, 0),
(291, 71, 'Lycée d\'Excellence Allassane Ouattara', '', '', '0', '0', 1, 0, 0),
(292, 119, 'UKYFVC5368 UNITED KINGDOM', '', '', '0', '0', 1, 0, 0),
(293, 71, 'CSU-COM CAFOP 2', '', '', '0', '0', 1, 0, 0),
(294, 36, 'CSU Adjamé-Bingerville', '', '', '0', '0', 1, 0, 0),
(295, 10, 'REGION TEST MAHOUAN', 'ADMIN', '0556750467', '123L', '43N', 1, 37, 0);

-- --------------------------------------------------------

--
-- Table structure for table `commune`
--

CREATE TABLE `commune` (
  `ID` mediumint UNSIGNED NOT NULL,
  `IDVILLE` mediumint UNSIGNED DEFAULT NULL,
  `COMMUNE` varchar(255) NOT NULL,
  `LAT` varchar(10) NOT NULL,
  `LON` varchar(10) NOT NULL
) ENGINE=MyISAM DEFAULT CHARSET=latin1;

--
-- Dumping data for table `commune`
--

INSERT INTO `commune` (`ID`, `IDVILLE`, `COMMUNE`, `LAT`, `LON`) VALUES
(1, 2, 'KORHOGO', '0', '0'),
(5, 4, 'ADZOPE', '0', '0'),
(6, 4, 'AGBOVILLE', '0', '0'),
(7, 4, 'AKOUPE', '0', '0'),
(8, 4, 'ALEPE', '0', '0'),
(9, 4, 'SIKENSI', '0', '0'),
(10, 4, 'TIASSALE', '0', '0'),
(11, 5, 'SAN-PEDRO', '0', '0'),
(12, 5, 'TABOU', '0', '0'),
(13, 5, 'SOUBRE', '0', '0'),
(14, 5, 'SASSANDRA', '0', '0'),
(15, 5, 'GUEYO', '0', '0'),
(16, 6, 'ODIENNE', '0', '0'),
(17, 6, 'MINIGNAN', '0', '0'),
(18, 6, 'TOUBA', '0', '0'),
(19, 7, 'DALOA', '0', '0'),
(20, 7, 'VAVOUA', '0', '0'),
(21, 7, 'ISSIA', '0', '0'),
(22, 8, 'GAGNOA', '0', '0'),
(23, 8, 'OUME', '0', '0'),
(24, 9, 'YAMOUSSOUKRO', '0', '0'),
(25, 9, 'TIEBISSOU', '0', '0'),
(26, 9, 'TOUMODI', '0', '0'),
(27, 9, 'DIDIEVI', '0', '0'),
(28, 37, 'ADJAME', '5.3531211', '-4.0222008'),
(29, 37, 'YOPOUGON', '0', '0'),
(31, 10, 'DABOU', '0', '0'),
(32, 10, 'JACQUEVILLE', '0', '0'),
(33, 10, 'GRAND-LAHOU', '0', '0'),
(34, 37, 'TREICHVILLE', '0', '0'),
(35, 37, 'KOUMASSI', '0', '0'),
(36, 37, 'COCODY', '0', '0'),
(37, 37, 'ABOBO', '5.4263155', '-4.0202247'),
(89, 37, 'MARCORY', '0', '0'),
(39, 37, 'ANYAMA', '0', '0'),
(40, 12, 'BOUAFLE', '0', '0'),
(41, 12, 'SINFRA', '0', '0'),
(42, 12, 'ZUENOULA', '0', '0'),
(43, 13, 'MAN', '0', '0'),
(44, 13, 'BIANKOUMAN', '0', '0'),
(45, 13, 'DANANE', '0', '0'),
(46, 13, 'ZOUHAN-HOUNIEN', '0', '0'),
(47, 14, 'GUIGLO', '0', '0'),
(48, 14, 'TOULEPLEU', '0', '0'),
(49, 14, 'DUEKOUE', '0', '0'),
(50, 14, 'BLOLEQUIN', '0', '0'),
(51, 14, 'BANGOLO', '0', '0'),
(52, 14, 'KOUIBLY', '0', '0'),
(53, 15, 'DIMBOKRO', '0', '0'),
(54, 15, 'BOCANDA', '0', '0'),
(55, 15, 'BONGOUANOU', '0', '0'),
(56, 15, 'DAOUKRO', '0', '0'),
(57, 15, 'MBAHIAKRO', '0', '0'),
(58, 15, 'PRIKRO', '0', '0'),
(59, 16, 'ABENGOUROU', '0', '0'),
(60, 16, 'AGNIBILEKROU', '0', '0'),
(61, 16, 'BETTIE', '0', '0'),
(62, 17, 'BOUNDIALI', '0', '0'),
(63, 17, 'FERKESSEDOUGOU', '0', '0'),
(64, 17, 'TENGRELA', '0', '0'),
(65, 17, 'OUANGOLODOUGOU', '0', '0'),
(66, 18, 'DIVO', '0', '0'),
(67, 18, 'LAKOTA', '0', '0'),
(68, 18, 'FRESCO', '0', '0'),
(69, 19, 'ABOISSO', '0', '0'),
(70, 19, 'ADIAKE', '0', '0'),
(71, 19, 'GRAND-BASSAM', '0', '0'),
(72, 20, 'BOUAKE', '0', '0'),
(73, 37, 'BINGERVILLE', '0', '0'),
(75, 20, 'SAKASSOU', '0', '0'),
(76, 20, 'BEOUMI', '0', '0'),
(77, 21, 'DABAKALA', '0', '0'),
(78, 21, 'KATIOLA', '0', '0'),
(79, 21, 'NIAKARAMADOUGOU', '0', '0'),
(80, 22, 'SEGUELA', '0', '0'),
(81, 22, 'MANKONO', '0', '0'),
(82, 23, 'BONDOUKOU', '0', '0'),
(83, 23, 'BOUNA', '0', '0'),
(84, 23, 'TANDA', '0', '0'),
(85, 23, 'NASSIAN', '0', '0'),
(87, 5, 'MEAGUI', '0', '0'),
(88, 27, 'BOUGOUANOU', '0', '0'),
(90, 37, 'PORT-BOUET', '0', '0'),
(91, 26, 'sddddddd', '123L', '43N'),
(92, 91, 'Commune TEST', '123L', '43N');

-- --------------------------------------------------------

--
-- Table structure for table `district`
--

CREATE TABLE `district` (
  `IDDIST` mediumint UNSIGNED NOT NULL,
  `IDREG` mediumint UNSIGNED DEFAULT NULL,
  `NOMDIST` varchar(255) NOT NULL,
  `RESPONSABLE` varchar(255) NOT NULL,
  `CONTACT` varchar(255) NOT NULL,
  `LAT` varchar(10) NOT NULL,
  `LON` varchar(10) NOT NULL
) ENGINE=MyISAM DEFAULT CHARSET=latin1;

--
-- Dumping data for table `district`
--

INSERT INTO `district` (`IDDIST`, `IDREG`, `NOMDIST`, `RESPONSABLE`, `CONTACT`, `LAT`, `LON`) VALUES
(1, 2, 'KORHOGO 1', 'KORHOGO RESPO', '123457', '0', '0'),
(2, 1, 'ADMIN', 'ADMIN', 'ADMIN', '0', '0'),
(5, 38, 'ADZOPE', '', '', '0', '0'),
(6, 4, 'AGBOVILLE', '', '', '0', '0'),
(7, 38, 'AKOUPE', '', '', '0', '0'),
(8, 38, 'ALEPE', '', '', '0', '0'),
(9, 4, 'SIKENSI', '', '', '0', '0'),
(10, 4, 'TIASSALE', '', '', '0', '0'),
(11, 36, 'SAN-PEDRO', '', '', '0', '0'),
(12, 36, 'TABOU', '', '', '0', '0'),
(13, 25, 'SOUBRE', '', '', '0', '0'),
(14, 5, 'SASSANDRA', '', '', '0', '0'),
(15, 25, 'GUEYO', '', '', '0', '0'),
(16, 6, 'ODIENNE', '', '', '0', '0'),
(17, 35, 'MINIGNAN', '', '', '0', '0'),
(18, 29, 'TOUBA', '', '', '0', '0'),
(19, 7, 'DALOA', '', '', '0', '0'),
(20, 7, 'VAVOUA', '', '', '0', '0'),
(21, 7, 'ISSIA', '', '', '0', '0'),
(22, 8, 'GAGNOA 1', '', '', '0', '0'),
(23, 8, 'OUME', '', '', '0', '0'),
(24, 9, 'YAMOUSSOUKRO', '', '', '0', '0'),
(25, 9, 'TIEBISSOU', '', '', '0', '0'),
(26, 9, 'TOUMODI', '', '', '0', '0'),
(27, 9, 'DIDIEVI', '', '', '0', '0'),
(28, 11, 'ADJAME-PLATEAU-ATTECOUBE', '', '', '0', '0'),
(29, 10, 'YOPOUGON-EST', '', '', '0', '0'),
(30, 10, 'YOPOUGON OUEST - SONGON', '', '', '0', '0'),
(31, 28, 'DABOU', '', '', '0', '0'),
(32, 28, 'JACQUEVILLE', '', '', '0', '0'),
(33, 28, 'GRAND-LAHOU', '', '', '0', '0'),
(34, 11, 'TREICHVILLE - MARCORY', '', '', '0', '0'),
(35, 11, 'KOUMASSI', '', '', '0', '0'),
(36, 11, 'COCODY - BINGERVILLE', '', '', '0', '0'),
(37, 10, 'ABOBO-EST', '', '', '0', '0'),
(38, 10, 'ABOBO-OUEST', '', '', '0', '0'),
(39, 10, 'ANYAMA', '', '', '0', '0'),
(40, 12, 'BOUAFLE', '', '', '0', '0'),
(41, 12, 'SINFRA', '', '', '0', '0'),
(42, 12, 'ZUENOULA', '', '', '0', '0'),
(43, 13, 'MAN', '', '', '0', '0'),
(44, 13, 'BIANKOUMAN', '', '', '0', '0'),
(45, 13, 'DANANE', '', '', '0', '0'),
(46, 13, 'ZOUHAN-HOUNIEN', '', '', '0', '0'),
(47, 14, 'GUIGLO', '', '', '0', '0'),
(48, 14, 'TOULEPLEU', '', '', '0', '0'),
(49, 33, 'DUEKOUE', '', '', '0', '0'),
(50, 14, 'BLOLEQUIN', '', '', '0', '0'),
(51, 33, 'BANGOLO', '', '', '0', '0'),
(52, 33, 'KOUIBLY', '', '', '0', '0'),
(53, 15, 'DIMBOKRO', '', '', '0', '0'),
(54, 15, 'BOCANDA', '', '', '0', '0'),
(55, 27, 'BONGOUANOU', '', '', '0', '0'),
(56, 34, 'DAOUKRO', '', '', '0', '0'),
(57, 34, 'MBAHIAKRO', '', '', '0', '0'),
(58, 34, 'PRIKRO', '', '', '0', '0'),
(59, 16, 'ABENGOUROU', '', '', '0', '0'),
(60, 16, 'AGNIBILEKROU', '', '', '0', '0'),
(61, 16, 'BETTIE', '', '', '0', '0'),
(62, 30, 'BOUNDIALI', '', '', '0', '0'),
(63, 37, 'FERKESSEDOUGOU', '', '', '0', '0'),
(64, 30, 'TENGRELA', '', '', '0', '0'),
(65, 37, 'OUANGOLODOUGOU', '', '', '0', '0'),
(66, 18, 'DIVO', '', '', '0', '0'),
(67, 18, 'LAKOTA', '', '', '0', '0'),
(68, 5, 'FRESCO', '', '', '0', '0'),
(69, 19, 'ABOISSO', '', '', '0', '0'),
(70, 19, 'ADIAKE', '', '', '0', '0'),
(71, 19, 'GRAND-BASSAM', '', '', '0', '0'),
(72, 20, 'BOUAKE NORD-OUEST', '', '', '0', '0'),
(73, 20, 'BOUAKE NORD-EST', '', '', '0', '0'),
(74, 20, 'BOUAKE SUD', '', '', '0', '0'),
(75, 20, 'SAKASSOU', '', '', '0', '0'),
(76, 20, 'BEOUMI', '', '', '0', '0'),
(77, 21, 'DABAKALA', '', '', '0', '0'),
(78, 21, 'KATIOLA', '', '', '0', '0'),
(79, 21, 'NIAKARAMADOUGOU', '', '', '0', '0'),
(80, 22, 'SEGUELA', '', '', '0', '0'),
(81, 31, 'MANKONO', '', '', '0', '0'),
(82, 23, 'BONDOUKOU', '', '', '0', '0'),
(83, 39, 'BOUNA', '', '', '0', '0'),
(84, 23, 'TANDA', '', '', '0', '0'),
(85, 39, 'NASSIAN', '', '', '0', '0'),
(86, 26, 'EPN', '', '', '0', '0'),
(87, 25, 'MEAGUI', '', '', '0', '0'),
(113, 2, 'DIKODOUGOU', 'KORHOGO RESPO', '123457', '0', '0'),
(89, 38, 'YAKASSE-ATTOBROU', '', '', '0', '0'),
(90, 2, 'KORHOGO 2', 'KORHOGO RESPO', '123457', '0', '0'),
(91, 11, 'PORT-BOUET - VRIDI', '', '', '0', '0'),
(92, 29, 'KORO', '', '', '0', '0'),
(93, 29, 'OUANINOU', '', '', '0', '0'),
(94, 30, 'KOUTO', '', '', '0', '0'),
(95, 31, 'DIANRA', '', '', '0', '0'),
(96, 31, 'KOUNAHIRI', '', '', '0', '0'),
(97, 39, 'DOROPO', '', '', '', ''),
(98, 39, 'TEHINI', '', '', '', ''),
(99, 14, 'TAI', '', '', '', ''),
(100, 35, 'KANIASSO', '', '', '0', '0'),
(101, 20, 'BOTRO', '', '', '0', '0'),
(102, 25, 'BUYO', '', '', '', ''),
(103, 8, 'GAGNOA 2', '', '', '0', '0'),
(104, 23, 'KOUN-FAO', '', '', '0', '0'),
(105, 23, 'SANDEGUE', '', '', '0', '0'),
(106, 23, 'TRANSUA', '', '', '0', '0'),
(107, 7, 'ZOUKOUGBEU', '', '', '0', '0'),
(108, 6, 'MADINANI', '', '', '0', '0'),
(109, 18, 'GUITRY', '', '', '0', '0'),
(110, 27, 'ARRAH', '0', '0', '0', '0'),
(111, 27, 'MBATTO', '0', '0', '0', '0'),
(112, 15, 'KOUASSI-KOUASSIKRO', '', '', '0', '0'),
(114, 2, 'MBENGUE', 'KORHOGO RESPO', '123457', '0', '0'),
(115, 2, 'SINEMATIALI', '', '123457', '0', '0'),
(116, 19, 'TIAPOUM', '', '123457', '0', '0'),
(117, 37, 'KONG', '', '', '0', '0'),
(118, 22, 'KANI', '', '', '0', '0'),
(119, 40, 'ANGLETERRE', '', '', '0', '0');

-- --------------------------------------------------------

--
-- Table structure for table `quartier`
--

CREATE TABLE `quartier` (
  `ID` mediumint UNSIGNED NOT NULL,
  `IDCOMMUNE` mediumint UNSIGNED NOT NULL,
  `QUARTIER` text NOT NULL,
  `LAT` varchar(10) NOT NULL,
  `LON` varchar(10) NOT NULL
) ENGINE=MyISAM DEFAULT CHARSET=latin1;

--
-- Dumping data for table `quartier`
--

INSERT INTO `quartier` (`ID`, `IDCOMMUNE`, `QUARTIER`, `LAT`, `LON`) VALUES
(1, 1, 'SINE', '0', '0'),
(2, 1, 'PETIT PARIS', '0', '0'),
(3, 1, 'KARAKORO', '0', '0'),
(4, 1, 'KONI', '0', '0'),
(5, 1, 'LATAHA', '0', '0'),
(6, 1, 'KOKO ION', '0', '0'),
(7, 1, 'NAPIU', '0', '0'),
(8, 1, 'KOMBORODOUGOU', '0', '0'),
(9, 1, 'BALEKAHA', '0', '0'),
(10, 1, 'KAFIOKAHA', '0', '0'),
(11, 1, 'PMI', '0', '0'),
(12, 1, 'DDS KORHOGO', '0', '0'),
(13, 1, 'DR BINGUEDOUGOU', '0', '0'),
(14, 1, 'CSU M\\\'BENGUE', '0', '0'),
(15, 1, 'CSR SEGUETIELLE', '0', '0'),
(16, 1, 'CSU NIOFOIN', '0', '0'),
(17, 1, 'CSU SIMASSO', '0', '0'),
(18, 1, 'CSU TORGO', '0', '0'),
(19, 1, 'CSU KANOMOBA', '0', '0'),
(20, 1, 'DR BAHOU AKAHA', '0', '0'),
(21, 1, 'CSU DIKO', '0', '0'),
(23, 1, ' CSU TIORO', '0', '0'),
(25, 86, 'QUARTIER HABITAT', '5.294508', '-4.004937'),
(26, 86, 'INHP-PORT-BOUET', '0', '0'),
(27, 86, 'INHP-YOP', '0', '0'),
(28, 35, 'HG-PB', '0', '0'),
(29, 35, 'CSU-VRIDI CANAL', '0', '0'),
(30, 35, 'CSU-PBG', '0', '0'),
(31, 36, 'PMI COCODY', '0', '0'),
(32, 36, 'CSU ANGRE', '0', '0'),
(33, 36, 'MERE MARIA', '0', '0'),
(34, 35, 'HG KOUMASSI', '0', '0'),
(35, 35, 'GROUPE CARITAS', '0', '0'),
(36, 35, 'CSU-PBDW', '0', '0'),
(37, 35, 'CSU-VRIDI CITE', '0', '0'),
(38, 38, 'PMI ABOBO MARCHE', '0', '0'),
(39, 38, 'HG-HOUPHOUET BOIGNY', '0', '0'),
(40, 37, 'CSU ABOBOTE', '0', '0'),
(41, 37, 'EL RALPHA', '0', '0'),
(42, 36, 'NIMATOULLAH', '0', '0'),
(43, 36, 'ANONO', '0', '0'),
(44, 36, 'CSU RIVIERA PALMERAIE', '0', '0'),
(45, 28, 'WILLIAMSVILLE', '5.333', '-4.033'),
(46, 28, 'DISPENSAIRE DE WILLY', '0', '0'),
(47, 28, 'CROIX ROUGE', '1', '1'),
(48, 28, 'MARIE THERESE ', '1', '1'),
(49, 34, 'HG-TREICHVILLE', '0', '0'),
(50, 34, 'HG-MARCORY', '0', '0'),
(51, 28, 'ATTECOUBE', '1', '1'),
(52, 34, 'CSU ANOUMANBO', '0', '0'),
(53, 28, 'PLATEAU', '1', '1'),
(54, 28, 'CSU ADJAME-SANTE', '0', '0'),
(55, 28, 'CSU ADJAME 220LOGT', '0', '0'),
(56, 29, 'CSU COM ANDOKOI', '0', '0'),
(57, 29, 'FSU COM WASSAKARA', '0', '0'),
(58, 38, 'FSU COM ABOBO SAGBE', '0', '0'),
(59, 37, 'CSU ABOBO BAOULE', '0', '0'),
(60, 29, 'FSU YOP TOIT ROUGE', '0', '0'),
(61, 34, 'CSU COM ALIODAN', '0', '0'),
(62, 29, 'CSU NAZARIEN', '0', '0'),
(63, 30, 'HG-YOPOUGON', '0', '0'),
(64, 35, 'CENTRE SOCIAL PB', '0', '0'),
(65, 35, 'CROIX ROUGE PB', '0', '0'),
(66, 29, 'FSU-COM YOP KOWEIT', '0', '0'),
(67, 29, 'FSU-COM YOP KOUTE', '0', '0'),
(68, 37, 'CSU-COM  KENNEDY  CLOUETCHA', '0', '0'),
(69, 38, 'CSU COM HENRIETTE KONAN BEDIE', '0', '0'),
(70, 34, 'CSU-COM ARRAS3', '0', '0'),
(71, 28, 'CMS ADJAME MUNICIPALITE', '0', '0'),
(72, 28, 'PLATEAU INSP', '0', '0'),
(73, 28, 'ATECOUBE PMI LOCODJRO', '0', '0'),
(74, 29, 'PMI ABOBODOUME', '00', '00'),
(75, 30, 'FSU COM YOP PORTBOUET2', '0', '0'),
(76, 30, 'FSU COM YOP GESCO', '0', '0'),
(77, 30, 'AGFOSIN YOP NIANGON', '0', '0'),
(78, 36, 'BLOCKHAUS COCODY', '0', '0'),
(79, 36, 'HG BINGERVILLE', '0', '0'),
(80, 36, 'PMI BINGERVILLE', '0', '0'),
(81, 35, 'CENTRE FATIMA', '0', '0'),
(82, 35, 'ZONE INDUSTRIELLE', '0', '0'),
(83, 35, 'CSU COM PANGOLIN', '0', '0'),
(84, 35, 'CSU COM AKROMIABLA', '0', '0'),
(85, 35, 'CENTRE SOCIAL', '0', '0'),
(86, 35, 'CSU COM ZOE BRUNO', '0', '0'),
(87, 35, 'CENTRE MEDICAL ENFANT JESUS', '0', '0'),
(88, 35, 'CSU COM DIVO', '0', '0'),
(89, 35, 'CIAK', '0', '0'),
(90, 37, 'CSU.COM HKB BANCO SUD ABOBO', '0', '0'),
(91, 38, 'CSU.COM PK18 ASSOMIN ABOBO', '0', '0'),
(92, 37, 'CSU.COM ABOBO BOCABO', '0', '0'),
(93, 39, 'PMI ANYAMA', '0', '0'),
(94, 39, 'ATP ANYAMA', '0', '0'),
(95, 39, 'DON ORION', '0', '0'),
(96, 39, 'DISPENSAIRE URBAIN ANYAMA', '0', '0'),
(97, 39, 'CHRIST ROI ANYAMA', '0', '0'),
(98, 30, 'CSU LOKOA', '0', '0'),
(99, 30, 'CSU SONGON YOP OUEST 2', '0', '0'),
(100, 71, 'HG BONOUA', '0', '0'),
(101, 71, 'CS YAHOU BONOUA', '0', '0'),
(102, 30, 'CSU ADIOPODOUME YOP OUEST 2', '0', '0'),
(103, 69, 'CHR ABOISSO', '0', '0'),
(104, 31, 'CS DABOU', '0', '0'),
(105, 30, 'CSU AZITO YOP OUEST 2', '0', '0'),
(106, 30, 'CSU LOKOA YOP OUEST 2', '0', '0'),
(107, 30, 'DISP SOEURS CATHERINE YOP OUEST 2', '0', '0'),
(108, 30, 'FSU ADIOPODOUME YOP OUEST 2', '0', '0'),
(109, 69, 'PMI ABOISSO', '0', '0'),
(110, 39, 'CS ANYAMA', '0', '0'),
(111, 36, 'CS COM BINGERVILLE', '0', '0'),
(112, 31, 'HG DABOU', '0', '0'),
(113, 35, 'CSU COM HB KOUMASSI', '0', '0'),
(114, 86, 'COLLECTIVITE INHP PB', '0', '0'),
(115, 71, 'HG GRAND BASSAM', '0', '0'),
(116, 24, 'PMI YAKRO', '0', '0'),
(117, 24, 'CHR YAKRO', '0', '0'),
(118, 24, 'CSU COM YAKRO DIOULABOUGOU', '0', '0'),
(119, 24, 'INHP YAKRO', '0', '0'),
(120, 24, 'CS YAKRO', '0', '0'),
(121, 24, 'CSU NZUESSI', '0', '0'),
(122, 32, 'HG JACQUEVILLE', '0', '0'),
(123, 24, 'CMS WALE', '0', '0'),
(124, 24, 'CSU MOROFE', '0', '0'),
(125, 39, 'CSU ATTINGUE', '0', '0'),
(126, 39, 'CSR ATTIEKOI', '0', '0'),
(127, 39, 'DR AHOUABO', '0', '0'),
(128, 32, 'DISP SASSAKO-BEGNINI', '0', '0'),
(129, 32, 'MAT SASSAKO-BEGNINI', '0', '0'),
(130, 32, 'DISP NDJEM', '0', '0'),
(131, 32, 'DISP IROBO', '0', '0'),
(132, 39, 'BROFODOUME', '0', '0'),
(133, 39, 'EBIMPE', '0', '0'),
(134, 39, 'CLINIQUE LE JOURDAIN', '0', '0'),
(135, 39, 'AKOUPE', '0', '0'),
(136, 39, 'AHOUE', '0', '0'),
(137, 39, 'AZAGUIE BLIDA', '0', '0'),
(138, 39, 'MPODY', '0', '0'),
(139, 39, 'LA ME', '0', '0'),
(140, 35, 'FSU VRIDI3', '0', '0'),
(141, 11, 'DDS SAN-PEDRO_COM-SUD', '0', '0'),
(142, 11, 'DDS SAN-PEDRO_COM-NE', '0', '0'),
(143, 11, 'DDS SAN-PEDRO', '0', '0'),
(144, 11, 'CHR SAN-PEDRO', '0', '0'),
(145, 11, 'CENTRE SOCIAL SAN-PEDRO', '0', '0'),
(146, 11, 'SSSU SAN-PEDRO', '0', '0'),
(147, 11, 'MATERNITE HKB BARDOT', '0', '0'),
(148, 11, 'PMI SAN-PEDRO', '0', '0'),
(149, 11, 'INFIRMERIE PRIVEE DJIGUIYA', '0', '0'),
(150, 11, 'CS NOTRE DAME DE LA CONSOLATA', '0', '0'),
(151, 11, 'MATERNITE ZIMBABWE', '0', '0'),
(152, 11, 'CENTRE DE SANTE TERRE ROUGE', '0', '0'),
(153, 13, 'CENTRE SOCIAL SOUBRE', '0', '0'),
(154, 13, 'CSR KONEDOUGOU', '0', '0'),
(155, 13, 'CSR OBROUAYO', '0', '0'),
(156, 13, 'CSU YABAYO', '0', '0'),
(157, 13, 'DDS SOUBRE', '0', '0'),
(158, 13, 'DR LESSIRI', '0', '0'),
(159, 13, 'HG SOUBRE', '0', '0'),
(160, 13, 'NOTRE DAME CALVAIRE', '0', '0'),
(161, 87, 'CSR DAHILI', '0', '0'),
(162, 87, 'DR GNAKOREAGUI', '0', '0'),
(163, 87, 'DR GNAMANGUI', '0', '0'),
(164, 87, 'DR IPOU N\\\\\\\'DRIKRO ZIAGUI', '0', '0'),
(165, 87, 'DR WALLEBO', '0', '0'),
(166, 87, 'DR TOUAGUI 2', '0', '0'),
(167, 87, 'HG MEAGUI', '0', '0'),
(168, 87, 'MATERNITE POGREAGUI', '0', '0'),
(169, 6, 'HG AGBOVILLE', '0', '0'),
(170, 6, 'PMI AGBOVILLE', '0', '0'),
(171, 35, 'FSU COM VRIDI 3', '0', '0'),
(172, 71, 'PMI GRD BASSAM', '0', '0'),
(173, 71, 'CENTRE SOCIAL GRD BASSAM', '0', '0'),
(174, 19, 'CSU GARAGE', '0', '0'),
(175, 19, 'MATERNITE MUN. KENNEDY', '0', '0'),
(176, 19, 'DDS-Daloa', '0', '0'),
(177, 19, 'PMI-DALOA', '0', '0'),
(178, 38, 'CSU COM BOCABO', '0', '0'),
(179, 38, 'CSU COM AGOUETO', '0', '0'),
(180, 38, 'CSU COM ASSOMIN', '0', '0'),
(181, 38, 'ABOBO ANONKOUA KOUTE', '0', '0'),
(182, 37, 'CES ABOBOTE', '0', '0'),
(183, 37, 'ABOBO AKEIKOI', '0', '0'),
(184, 37, 'FSU COM ABOBO AVOCATIER', '0', '0'),
(185, 37, 'CES CLOUETCHA', '0', '0'),
(186, 38, 'ABOBO-SOUTRA', '0', '0'),
(187, 38, 'FSU COM ANOKOI', '0', '0'),
(188, 53, 'CHR DIMBOKRO', '0', '0'),
(189, 53, 'PMI DIMBOKRO', '0', '0'),
(190, 53, 'NDA DIMBOKRO', '0', '0'),
(191, 86, 'INHP DIMBOKRO', '0', '0'),
(192, 53, 'CENTRE SOCIAL DIMBOKRO', '0', '0'),
(193, 34, 'CS TREICHVILLE', '0', '0'),
(194, 36, 'HMA', '0', '0'),
(195, 28, 'CSU COM MACACI', '0', '0'),
(196, 86, 'PETROIVOIRE', '0', '0'),
(197, 86, 'ORANGE CI', '0', '0'),
(198, 34, 'FDFP', '0', '0'),
(199, 6, 'AZAGUIE', '0', '0'),
(200, 86, 'ANADER', '0', '0'),
(201, 86, 'NOTRE DAME', '0', '0'),
(219, 35, 'ST-MICHEL', '0', '0'),
(202, 86, 'ORANGE EVAC', '', ''),
(203, 86, 'INHP BOUAKE', '0', '0'),
(204, 73, 'SOKOURA', '2', '2'),
(206, 73, 'BELLE-VILLE', '1', '1'),
(207, 73, 'CSC KOTIA KOFFIKRO', '0', '0'),
(208, 73, 'MATERNITE TOURE', '0', '0'),
(209, 72, 'CSU DIEZOU KOUAMEKRO', '0', '0'),
(210, 72, 'CV DISTRICT', '0', '0'),
(211, 72, 'PEDIATRIE CHU BOUAKE', '0', '0'),
(212, 72, 'HP NGATTAKRO', '0', '0'),
(213, 72, 'CSU BROUKRO', '0', '0'),
(214, 72, 'CSU DARES SALAM', '0', '0'),
(215, 72, 'FSU AHOUGNANSSOU', '0', '0'),
(216, 74, 'CSU KOKO', '0', '0'),
(217, 74, 'CSU NIMBO', '0', '0'),
(218, 74, 'CSU AIR FRANCE', '0', '0'),
(220, 86, 'NESTLE CRD', '0', '0'),
(221, 36, 'CSU GENIE 2000', '0', '0'),
(222, 86, 'NSIA', '0', '0'),
(223, 26, 'TOUMODI', '0', '0'),
(224, 26, 'HG TOUMODI', '0', '0'),
(225, 26, 'CSU BINAVA', '0', '0'),
(226, 26, 'CS TOUMODI', '0', '0'),
(227, 66, 'NDA', '0', '0'),
(228, 66, 'DISPENSAIRE', '0', '0'),
(229, 66, 'CNPS', '0', '0'),
(230, 66, 'CHR', '0', '0'),
(231, 66, 'ONG', '0', '0'),
(232, 40, 'PMI BOUAFLE', '0', '0'),
(233, 40, 'MATERNITE DIOULABOUGOU', '0', '0'),
(234, 40, 'CHR BOUAFLE', '0', '0'),
(235, 86, 'SOUSCRIPTION EN LIGNE', '', ''),
(236, 86, 'ANSUT', '0', '0'),
(237, 35, 'KOUMASSI NORD-EST 05', '0', '0'),
(238, 34, 'CMC TREICHVILLE', '0', '0'),
(239, 24, 'CSU NZUESSI', '0', '0'),
(240, 29, 'POLYCLINIQUE YOPOUGON', '0', '0'),
(241, 88, 'HG MBATTO', '0', '0'),
(242, 59, 'CHR ABENGOUROU', '0', '0'),
(243, 59, 'PMI ABENGOUROU', '0', '0'),
(244, 59, 'MATERNITE ABENGOUROU', '0', '0'),
(245, 86, 'CENTRE ALIVE FORMATION', '5.294508', '-4.004937'),
(246, 86, 'ORANGE OM', '', ''),
(247, 29, 'YOPOUGON SANTE', '0', '0'),
(248, 5, 'HG ADZOPE', '0', '0'),
(249, 5, 'PMI ADZOPE', '0', '0'),
(250, 86, 'CNET 2020-2021', '0', '0'),
(251, 86, 'CNET 2019-2020', '0', '0'),
(252, 86, 'INFAS 2020-2021', '0', '0'),
(255, 86, 'INHP BINGERVILLE', '0', '0'),
(257, 86, 'INHP ABOBO', '0', '0'),
(258, 29, 'CSU COM YAO SEHI', '0', '0'),
(259, 37, 'CS ABOBO SOEUR', '0', '0'),
(260, 29, 'CS YOP CITE MACA', '0', '0'),
(261, 79, 'HG NIAKARA', '0', '0'),
(262, 79, 'PMI NIAKARA', '0', '0'),
(264, 86, 'INHP ABOBO ANTENNE HABITAT', '0', '0'),
(265, 86, 'CNET 2021-2022', '0', '0'),
(266, 30, 'FSU MICAO', '0', '0'),
(267, 36, 'FSU COLOMBIE', '0', '0'),
(268, 28, 'AbidjanTest-555', '5.3816794', '-4.007245'),
(269, 37, 'NEW QUARTIER TEST', '123L', '43N');

-- --------------------------------------------------------

--
-- Table structure for table `region`
--

CREATE TABLE `region` (
  `IDREG` int NOT NULL,
  `NOMREG` text NOT NULL,
  `RESPONSABLE` varchar(255) NOT NULL,
  `CONTACT` varchar(255) NOT NULL,
  `LAT` varchar(10) NOT NULL,
  `LON` varchar(10) NOT NULL
) ENGINE=MyISAM DEFAULT CHARSET=latin1;

--
-- Dumping data for table `region`
--

INSERT INTO `region` (`IDREG`, `NOMREG`, `RESPONSABLE`, `CONTACT`, `LAT`, `LON`) VALUES
(1, 'GIA', 'NOEL', '00000000', '0', '0'),
(2, 'PORO', 'GOKOU Oboho Sébastien', '11111111', '0', '0'),
(4, 'AGNEBY-TIASSA', 'KOFFI DKOUAKOU EUGENE', '', '0', '0'),
(5, 'GBOKLE', '', '', '0', '0'),
(6, 'KABADOUGOU', '', '', '0', '0'),
(7, 'HAUT-SASSANDRA', '', '', '0', '0'),
(8, 'GOH', '', '', '0', '0'),
(9, 'BELIER', '', '', '0', '0'),
(10, 'ABIDJAN 1', '', '', '5.3399', '-4.0329'),
(11, 'ABIDJAN 2', '', '', '5.2954', '-3.9885'),
(12, 'MARAHOUE', '', '', '0', '0'),
(13, 'MAN(TONKPI)', '', '', '0', '0'),
(14, 'CAVALLY', '', '', '0', '0'),
(15, 'NZI', '', '', '0', '0'),
(16, 'INDENIE DJUABLIN', '', '', '0', '0'),
(18, 'LOH-DJIBOUA', '', '', '0', '0'),
(19, 'SUD-COMOE', '', '', '5.2160', '-3.7313'),
(20, 'GBEKE', '', '', '0', '0'),
(21, 'HAMBOL', '', '', '0', '0'),
(22, 'WORODOUGOU', '', '', '0', '0'),
(23, 'BOUNKANI', '', '', '0', '0'),
(24, 'BAS SASSANDRA', '', '', '0', '0'),
(25, 'NAWA', '', '', '0', '0'),
(26, 'EPN', '', '', '0', '0'),
(27, 'MORONOU', '0', '0', '0', '0'),
(28, 'GRANDS PONTS', '', '', '5.3399', '-4.0329'),
(29, 'BAFFING', '', '', '0', '0'),
(30, 'BAGOUE', '', '', '0', '0'),
(31, 'BERE', '', '', '0', '0'),
(32, 'GONTOUGO', '', '', '0', '0'),
(33, 'GUEMON', '', '', '0', '0'),
(34, 'IFOU', '', '', '0', '0'),
(35, 'FOLON', '', '', '0', '0'),
(36, 'SAN-PEDRO', '', '', '0', '0'),
(37, 'TCHOLOGO', '', '', '0', '0'),
(38, 'ME', '', '', '0', '0'),
(40, 'EUROPE', '', '', '0', '0'),
(41, 'REGION TEST', 'MAHOUAN', '0556750467', '123L', '43N'),
(42, 'REGION TEST', 'MAHOUAN', '0556750467', '123L', '43N'),
(43, 'REGION TEST', 'MAHOUAN', '0556750467', '123L', '43N'),
(44, 'Alexi', 'ADMIN', '0556750467', '123L', '43N');

-- --------------------------------------------------------

--
-- Table structure for table `role`
--

CREATE TABLE `role` (
  `role_id` int NOT NULL,
  `role_libelle` varchar(25) NOT NULL
) ENGINE=MyISAM DEFAULT CHARSET=utf8mb3;

--
-- Dumping data for table `role`
--

INSERT INTO `role` (`role_id`, `role_libelle`) VALUES
(1, 'Administrateur'),
(2, 'Superviseur'),
(3, 'Directeur Regional'),
(4, 'Directeur District'),
(5, 'Agent Saisie'),
(6, 'Invite'),
(7, 'Agent Saisie Plus'),
(8, 'Consultation'),
(9, 'Directeur Centre'),
(10, 'Agent de certification');

-- --------------------------------------------------------

--
-- Table structure for table `user_entreprise`
--

CREATE TABLE `user_entreprise` (
  `id` int NOT NULL,
  `nom_ese` varchar(255) NOT NULL COMMENT 'Nom de l''entreprise',
  `login` varchar(255) NOT NULL,
  `password` varchar(255) NOT NULL,
  `password_clear` varchar(255) NOT NULL COMMENT 'le password en clair',
  `role` enum('1','2','3') NOT NULL COMMENT '1 Admin general, 2 admin central, 3 consultation ',
  `statut` int NOT NULL COMMENT '1 actif; 0 innactif',
  `DATECREATION` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `DATEACTIVATION` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COMMENT='liste les identifiants des utilisateurs de e-voir entreprise';

--
-- Dumping data for table `user_entreprise`
--

INSERT INTO `user_entreprise` (`id`, `nom_ese`, `login`, `password`, `password_clear`, `role`, `statut`, `DATECREATION`, `DATEACTIVATION`) VALUES
(1, 'PETROIVOIRE', 'adminpetroivoire', '827ccb0eea8a706c4c34a16891f84e7b', '12345', '1', 1, '2020-10-21 23:56:39', '0000-00-00 00:00:00'),
(2, 'ORANGE CI', 'adminoci', '827ccb0eea8a706c4c34a16891f84e7b', '12345', '1', 1, '2020-10-21 23:56:39', '0000-00-00 00:00:00'),
(3, 'ANADER', 'adminanader', '827ccb0eea8a706c4c34a16891f84e7b', '12345', '1', 1, '2020-10-21 23:56:39', '0000-00-00 00:00:00'),
(4, 'GIA', 'admingia', '7488e331b8b64e5794da3fa4eb10ad5d', 'admin12345', '1', 1, '2020-10-21 23:56:39', '0000-00-00 00:00:00'),
(5, 'NESTLE CRD', 'adminnestlecrd', '827ccb0eea8a706c4c34a16891f84e7b', '12345', '1', 1, '2020-10-21 23:56:39', '0000-00-00 00:00:00'),
(6, 'CNET', 'amanizhenri@yahoo.fr', '827ccb0eea8a706c4c34a16891f84e7b', '12345', '1', 1, '2020-10-21 23:56:39', '0000-00-00 00:00:00'),
(7, 'INFAS', 'infas@opisms.org', '827ccb0eea8a706c4c34a16891f84e7b', '12345', '1', 1, '2020-10-21 23:56:39', '0000-00-00 00:00:00'),
(8, 'VACCICO', 'vaccico', 'a608cb7f28090bf1811a5a518d139a42', 'Vaccin+cO', '1', 1, '2023-11-17 07:25:39', '2023-11-17 07:25:39'),
(9, 'aboukroum@yahoo.fr', 'aboukroum@yahoo.fr', '7423cae1effeab7a5b5eeb2a73a79dc6', '#123#', '1', 1, '2024-01-30 07:25:39', '2024-01-30 07:25:39'),
(10, 'cmust.ci@gmail.com', 'cmust.ci@gmail.com', '45b29cd797e02e3dbeec8e0880600224', '*345*', '1', 1, '2024-01-30 07:25:39', '2024-01-30 07:25:39'),
(11, 'drh@socgen.com', 'drh@socgen.com', '45b29cd797e02e3dbeec8e0880600224', '*345*', '1', 1, '2025-02-14 07:25:39', '2024-02-14 07:25:39');

-- --------------------------------------------------------

--
-- Table structure for table `ville`
--

CREATE TABLE `ville` (
  `ID` mediumint UNSIGNED NOT NULL,
  `IDREG` mediumint UNSIGNED DEFAULT NULL,
  `VILLE` varchar(255) NOT NULL,
  `LAT` varchar(10) NOT NULL,
  `LON` varchar(10) NOT NULL
) ENGINE=MyISAM DEFAULT CHARSET=latin1;

--
-- Dumping data for table `ville`
--

INSERT INTO `ville` (`ID`, `IDREG`, `VILLE`, `LAT`, `LON`) VALUES
(1, 2, 'KORHOGO', '0', '0'),
(5, 4, 'ADZOPE', '0', '0'),
(6, 4, 'AGBOVILLE', '0', '0'),
(7, 4, 'AKOUPE', '0', '0'),
(8, 4, 'ALEPE', '0', '0'),
(9, 4, 'SIKENSI', '0', '0'),
(10, 4, 'TIASSALE', '0', '0'),
(11, 5, 'SAN-PEDRO', '0', '0'),
(12, 5, 'TABOU', '0', '0'),
(13, 5, 'SOUBRE', '0', '0'),
(14, 5, 'SASSANDRA', '0', '0'),
(15, 5, 'GUEYO', '0', '0'),
(16, 6, 'ODIENNE', '0', '0'),
(17, 6, 'MINIGNAN', '0', '0'),
(18, 6, 'TOUBA', '0', '0'),
(19, 7, 'DALOA', '0', '0'),
(20, 7, 'VAVOUA', '0', '0'),
(21, 7, 'ISSIA', '0', '0'),
(22, 8, 'GAGNOA', '0', '0'),
(23, 8, 'OUME', '0', '0'),
(24, 9, 'YAMOUSSOUKRO', '0', '0'),
(25, 9, 'TIEBISSOU', '0', '0'),
(26, 9, 'TOUMODI', '0', '0'),
(27, 9, 'DIDIEVI', '0', '0'),
(28, 10, 'ADJAME-PLATEAU-ATTECOUBE', '0', '0'),
(30, 10, 'YOPOUGON OUEST - SONGON', '0', '0'),
(31, 10, 'DABOU', '0', '0'),
(32, 10, 'JACQUEVILLE', '0', '0'),
(33, 10, 'GRAND-LAHOU', '0', '0'),
(37, 11, 'ABIDJAN', '5.3444883', '-4.0952396'),
(39, 11, 'ANYAMA', '0', '0'),
(40, 12, 'BOUAFLE', '0', '0'),
(41, 12, 'SINFRA', '0', '0'),
(42, 12, 'ZUENOULA', '0', '0'),
(43, 13, 'MAN', '0', '0'),
(44, 13, 'BIANKOUMAN', '0', '0'),
(45, 13, 'DANANE', '0', '0'),
(46, 13, 'ZOUHAN-HOUNIEN', '0', '0'),
(47, 14, 'GUIGLO', '0', '0'),
(48, 14, 'TOULEPLEU', '0', '0'),
(49, 14, 'DUEKOUE', '0', '0'),
(50, 14, 'BLOLEQUIN', '0', '0'),
(51, 14, 'BANGOLO', '0', '0'),
(52, 14, 'KOUIBLY', '0', '0'),
(53, 15, 'DIMBOKRO', '0', '0'),
(54, 15, 'BOCANDA', '0', '0'),
(55, 15, 'BONGOUANOU', '0', '0'),
(56, 15, 'DAOUKRO', '0', '0'),
(57, 15, 'MBAHIAKRO', '0', '0'),
(58, 15, 'PRIKRO', '0', '0'),
(59, 16, 'ABENGOUROU', '0', '0'),
(60, 16, 'AGNIBILEKROU', '0', '0'),
(61, 16, 'BETTIE', '0', '0'),
(62, 17, 'BOUNDIALI', '0', '0'),
(63, 17, 'FERKESSEDOUGOU', '0', '0'),
(64, 17, 'TENGRELA', '0', '0'),
(65, 17, 'OUANGOLODOUGOU', '0', '0'),
(66, 18, 'DIVO', '0', '0'),
(67, 18, 'LAKOTA', '0', '0'),
(68, 18, 'FRESCO', '0', '0'),
(69, 19, 'ABOISSO', '0', '0'),
(70, 19, 'ADIAKE', '0', '0'),
(71, 19, 'GRAND-BASSAM', '0', '0'),
(73, 20, 'BOUAKE', '0', '0'),
(75, 20, 'SAKASSOU', '0', '0'),
(76, 20, 'BEOUMI', '0', '0'),
(77, 21, 'DABAKALA', '0', '0'),
(78, 21, 'KATIOLA', '0', '0'),
(79, 21, 'NIAKARAMADOUGOU', '0', '0'),
(80, 22, 'SEGUELA', '0', '0'),
(81, 22, 'MANKONO', '0', '0'),
(82, 23, 'BONDOUKOU', '0', '0'),
(83, 23, 'BOUNA', '0', '0'),
(84, 23, 'TANDA', '0', '0'),
(85, 23, 'NASSIAN', '0', '0'),
(87, 5, 'MEAGUI', '0', '0'),
(88, 27, 'BOUGOUANOU', '0', '0'),
(89, 4, 'VILLE TEST', '123L', '43N'),
(90, 10, 'VILLE TEST', '123L', '43N'),
(91, 10, 'AAAAAAAAAAAA TEST', '123L', '43N'),
(92, 11, 'GGGG', '123L', '43N');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `affectation_entreprise`
--
ALTER TABLE `affectation_entreprise`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `centre`
--
ALTER TABLE `centre`
  ADD PRIMARY KEY (`IDCENTR`);

--
-- Indexes for table `commune`
--
ALTER TABLE `commune`
  ADD PRIMARY KEY (`ID`),
  ADD KEY `IDREG` (`IDVILLE`);

--
-- Indexes for table `district`
--
ALTER TABLE `district`
  ADD PRIMARY KEY (`IDDIST`),
  ADD KEY `IDREG` (`IDREG`);

--
-- Indexes for table `quartier`
--
ALTER TABLE `quartier`
  ADD PRIMARY KEY (`ID`);

--
-- Indexes for table `region`
--
ALTER TABLE `region`
  ADD PRIMARY KEY (`IDREG`);

--
-- Indexes for table `role`
--
ALTER TABLE `role`
  ADD PRIMARY KEY (`role_id`);

--
-- Indexes for table `user_entreprise`
--
ALTER TABLE `user_entreprise`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `ville`
--
ALTER TABLE `ville`
  ADD PRIMARY KEY (`ID`),
  ADD KEY `IDREG` (`IDREG`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `affectation_entreprise`
--
ALTER TABLE `affectation_entreprise`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=36;

--
-- AUTO_INCREMENT for table `centre`
--
ALTER TABLE `centre`
  MODIFY `IDCENTR` mediumint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=296;

--
-- AUTO_INCREMENT for table `commune`
--
ALTER TABLE `commune`
  MODIFY `ID` mediumint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=93;

--
-- AUTO_INCREMENT for table `district`
--
ALTER TABLE `district`
  MODIFY `IDDIST` mediumint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=120;

--
-- AUTO_INCREMENT for table `quartier`
--
ALTER TABLE `quartier`
  MODIFY `ID` mediumint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=270;

--
-- AUTO_INCREMENT for table `region`
--
ALTER TABLE `region`
  MODIFY `IDREG` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=45;

--
-- AUTO_INCREMENT for table `role`
--
ALTER TABLE `role`
  MODIFY `role_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

--
-- AUTO_INCREMENT for table `user_entreprise`
--
ALTER TABLE `user_entreprise`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT for table `ville`
--
ALTER TABLE `ville`
  MODIFY `ID` mediumint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=93;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
