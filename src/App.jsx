import React, { useState, useEffect, useCallback } from 'react';
import { Button, Spin, message, Divider } from 'antd';
import { RocketOutlined } from '@ant-design/icons';
import LocationList from './components/LocationList';
import './App.css';

// --- Configuration constants ---
const MAX_SAVED_ORIGINS = 10;
const MAX_DESTINATIONS = 10;
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

const App = () => {
  // --- States ---
  // const [origins, setOrigins] = useState([]);
  // const [destinations, setDestinations] = useState([]);

  const initialCurrentLocation = {
    key: 'current_location',
    address: '📍 Ubicación Actual (clic en ↻ para obtener)',
    coords: null
  };

  // const [origins, setOrigins] = useState(() => {
  //   return JSON.parse(localStorage.getItem("savedOrigins")) || [];
  // });
  
  const [origins, setOrigins] = useState(() => {
    const savedOrigins = JSON.parse(localStorage.getItem("savedOrigins")) || [];
    // Combines placeholder with loaded origins
    return [initialCurrentLocation, ...savedOrigins];
  });

  const [destinations, setDestinations] = useState(() => {    
    return JSON.parse(localStorage.getItem("savedDestinations")) || [];
  });


  const [selectedOrigin, setSelectedOrigin] = useState(null);
  const [isApiLoaded, setIsApiLoaded] = useState(false);
  const [isLoadingLocation, setIsLoadingLocation] = useState(true);
  const [isLoadingCalculation, setIsLoadingCalculation] = useState(false);

  // --- Function for load Google Maps script ---
const loadGoogleMapsApi = () => {
  if (window.google && window.google.maps) {
    setIsApiLoaded(true);
    return;
  }

  const existingScript = document.getElementById('google-maps-script');
  if (existingScript) return;

  // 1. Create the callback function and attach it to the window object
  // This is required so that the Google API can call it globally.  
  window.initMap = () => {
    setIsApiLoaded(true);
    
    // Cleanup: Once executed, we can remove it from the window object
    delete window.initMap; 
  };

  // 2. Create script tag
  const script = document.createElement('script');
  script.id = 'google-maps-script';
  
  // 3. Modify the URL to use the "bootstrap loader" with loading=async and the callback
  script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places&loading=async&callback=initMap`;
  script.onerror = () => message.error('No se pudo cargar la API de Google Maps.');
    
  // We no longer need script.async, script.defer, or script.onload.
  // The new loading method handles everything more efficiently.
  document.head.appendChild(script);
};  
  // --- Function to get the current location ---
  const getCurrentLocation = useCallback((showMessages = false) => {
    if (!navigator.geolocation) {
      message.error('La geolocalización no es soportada por este navegador.');
      setIsLoadingLocation(false);
      return;
    }
    setIsLoadingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const geocoder = new window.google.maps.Geocoder();
        geocoder.geocode({ location: { lat: latitude, lng: longitude } }, (results, status) => {
          if (status === 'OK' && results[0]) {
            const currentLocation = {
              key: 'current_location',
              address: `📍 Ubicación Actual: ${results[0].formatted_address}`,
              coords: { lat: latitude, lng: longitude }
            };
            setOrigins(prev => [currentLocation, ...prev.filter(o => o.key !== 'current_location')]);
            if (showMessages) message.success('Ubicación actualizada.');
          } else {
            if (showMessages) message.error('No se pudo obtener la dirección de la ubicación actual.');
          }
          setIsLoadingLocation(false);
        });
      },
      () => {
        message.error('No se pudo obtener la ubicación. Revise los permisos.');
        setIsLoadingLocation(false);
      }
    );
  }, []);

  // --- useEffect to load API ---
  useEffect(() => {
     
    loadGoogleMapsApi();
    
  }, []);
  
  // --- useEffect to get the location when the API is ready ---
  useEffect(() => {
    if (isApiLoaded) {
      getCurrentLocation();
    }
  }, [isApiLoaded, getCurrentLocation]);

  // --- useEffect to persist data in localStorage ---
  useEffect(() => {    
    localStorage.setItem('savedOrigins', JSON.stringify(origins.filter(o => o.key !== 'current_location')));
  }, [origins]);

  useEffect(() => {
    localStorage.setItem('savedDestinations', JSON.stringify(destinations));
  }, [destinations]);

  // --- Functions to handle origins 
  const handleAddOrigin = (address) => {
    const newOrigin = { key: `origin_${Date.now()}`, address };
    setOrigins(prev => [...prev, newOrigin]);
  };

  const handleUpdateOrigin = (key, newAddress) => {
    setOrigins(prev => prev.map(o => (o.key === key ? { ...o, address: newAddress } : o)));
  };

  const handleDeleteOrigin = (key) => {
    setOrigins(prev => prev.filter(o => o.key !== key));
  };
  
  // --- Functions to handle destinations ---
  const handleAddDestination = (address) => {
    const newDestination = { key: `dest_${Date.now()}`, address };
    setDestinations(prev => [...prev, newDestination]);
  };

  const handleUpdateDestination = (key, newAddress) => {
    setDestinations(prev => prev.map(d => (d.key === key ? { ...d, address: newAddress } : d)));
  };

  const handleDeleteDestination = (key) => {
    setDestinations(prev => prev.filter(d => d.key !== key));
  };

  // --- Main function for calculating times 
  const handleCalculateTimes = () => {
    if (!selectedOrigin || destinations.length === 0) {
      message.warn('Debe seleccionar un origen y tener al menos un destino.');
      return;
    }

    setIsLoadingCalculation(true);
    const originLocation = origins.find(o => o.key === selectedOrigin);

    const distanceMatrixService = new window.google.maps.DistanceMatrixService();
    distanceMatrixService.getDistanceMatrix(
      {
        origins: [originLocation.coords ? new window.google.maps.LatLng(originLocation.coords.lat, originLocation.coords.lng) : originLocation.address],
        destinations: destinations.map(d => d.address),
        travelMode: 'DRIVING',
        drivingOptions: {
          departureTime: new Date(),
          trafficModel: 'bestguess',
        },
      },
      (response, status) => {
        setIsLoadingCalculation(false);
        if (status === 'OK') {
          const results = response.rows[0].elements;
          const updatedDestinations = destinations.map((dest, index) => {
            const result = results[index];
            if (result.status === 'OK') {
              const durationInTraffic = result.duration_in_traffic;
              const duration = result.duration;

              // Simple logic to color the traffic text
              let trafficClassName = 'traffic-good';
              if (durationInTraffic.value > duration.value * 1.5) {
                trafficClassName = 'traffic-bad';
              } else if (durationInTraffic.value > duration.value * 1.2) {
                trafficClassName = 'traffic-medium';
              }

              return { ...dest, duration: duration, durationInTraffic: durationInTraffic, trafficClassName };
            }
            return { ...dest, duration: {text: "No encontrado"}, durationInTraffic: {text: "No encontrado"} };
          });
          setDestinations(updatedDestinations);
          message.success('Tiempos calculados con éxito.');
        } else {
          message.error('Error al calcular las distancias: ' + status);
        }
      }
    );
  };


  return (
    <div className="app-container">
      <Spin spinning={isLoadingLocation || !isApiLoaded} tip={!isApiLoaded ? "Cargando API de Google..." : "Obteniendo ubicación..."}>
        <LocationList
          title="1. Elige tu Origen"
          locations={origins}
          type="origin"
          onAdd={handleAddOrigin}
          onUpdate={handleUpdateOrigin}
          onDelete={handleDeleteOrigin}
          onSelect={setSelectedOrigin}
          selectedKey={selectedOrigin}
          maxItems={MAX_SAVED_ORIGINS}
          isApiLoaded={isApiLoaded}
          onRefreshCurrentLocation={() => getCurrentLocation(true)}
        />
      </Spin>
      
      <Divider />

      <LocationList
        title="2. Ingresa tus Destinos"
        locations={destinations}
        type="destination"
        onAdd={handleAddDestination}
        onUpdate={handleUpdateDestination}
        onDelete={handleDeleteDestination}
        maxItems={MAX_DESTINATIONS}
        isApiLoaded={isApiLoaded}
      />
      
      <div className="calculate-button-container">
        <Button
          type="primary"
          icon={<RocketOutlined />}
          size="large"
          block
          onClick={handleCalculateTimes}
          disabled={!selectedOrigin || destinations.length === 0 || isLoadingCalculation}
          loading={isLoadingCalculation}
        >
          Calcular Tiempos de Viaje
        </Button>
      </div>
    </div>
  );
};

export default App;